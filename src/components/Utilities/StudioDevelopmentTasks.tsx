import React, { useEffect, useMemo, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { writeProjectText } from "../../runtime/codeStudioFilesystem";
import { discoverDevelopmentTasks, planDevelopmentTask, readTaskConfig, TASK_FILE, type DevelopmentTask } from "../../runtime/studioDevelopmentTasks";
import type { StudioWorkflow } from "../../runtime/studioWorkflows";

export function StudioDevelopmentTasks({ project, update, native, execute, runBrowser, busy, onRunning }: {
  project: SandboxProject;
  update(fn: (project: SandboxProject) => SandboxProject): void;
  native?: { scripts: Partial<Record<"build" | "test" | "dev" | "server", string>>; ready: boolean };
  execute(kind: NonNullable<DevelopmentTask["nativeKind"]>, signal: AbortSignal): Promise<{ failed: boolean; output: string; state: string }>;
  runBrowser(name: string, workflow: StudioWorkflow): void;
  busy: boolean;
  onRunning(running: boolean): void;
}) {
  const discovery = useMemo(() => {
    try { return { tasks: discoverDevelopmentTasks(project, native), error: "" }; }
    catch (error) { return { tasks: [], error: error instanceof Error ? error.message : "Invalid task configuration." }; }
  }, [project, native]);
  const [selected, setSelected] = useState("browser:diagnostics");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [running, setRunning] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const task = discovery.tasks.find(item => item.id === selected);
  let plan: DevelopmentTask[] = [];
  let planError = "";
  if (task && !task.unavailable) {
    try { plan = planDevelopmentTask(discovery.tasks, task.id); }
    catch (reason) { planError = reason instanceof Error ? reason.message : "Invalid dependencies."; }
  }
  const run = async () => {
    if (!task || !plan.length || busy || running) return;
    setError(""); setResult("");
    if (task.nativeKind) {
      const abort = new AbortController(); controller.current = abort; setRunning(true); onRunning(true);
      try {
        const operation = await execute(task.nativeKind, abort.signal);
        setResult((operation.failed ? "Failed" : operation.state === "running" ? "Ready. Stop the process in Native Runtime." : "Completed") + "\n" + operation.output);
      } catch (reason) { setError(abort.signal.aborted ? "Task cancelled." : reason instanceof Error ? reason.message : "Task failed."); }
      finally { controller.current = null; setRunning(false); onRunning(false); }
      return;
    }
    const steps = plan.flatMap(item => item.workflow?.steps ?? []);
    if (!steps.length || steps.length > 100) { setError("Task plan must contain 1 to 100 steps."); return; }
    try { runBrowser(task.label, { steps, stopOnFailure: true }); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Task failed."); }
  };
  const save = () => {
    try {
      const old = project.files.find(file => file.name === TASK_FILE)?.content;
      const next = writeProjectText(project, TASK_FILE, draft);
      readTaskConfig(next.files);
      const tasks = discoverDevelopmentTasks(next, native);
      for (const item of tasks.filter(item => item.id.startsWith("task:"))) planDevelopmentTask(tasks, item.id);
      update(current => {
        if (current.files.find(file => file.name === TASK_FILE)?.content !== old) throw new Error("Task configuration changed. Reopen the editor.");
        return writeProjectText(current, TASK_FILE, draft);
      });
      setEditing(false); setError("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Invalid task configuration."); }
  };
  return <section aria-label="Development tasks">
    <h3>Development tasks</h3>
    {editing ? <>
      <label>{TASK_FILE}<textarea rows={10} value={draft} onChange={event => setDraft(event.target.value)} spellCheck={false}/></label>
      <div className="cp-toolbar-group"><button className="cp-btn" onClick={save}>Save tasks</button><button className="cp-btn" onClick={() => { setEditing(false); setError(""); }}>Cancel task edit</button></div>
    </> : <>
      <label>Task <select value={task?.id ?? ""} onChange={event => { setSelected(event.target.value); setError(""); setResult(""); }}>
        {!task && <option value="">Select a task</option>}
        {discovery.tasks.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      {task && <p><code>{task.command}</code><br/>Directory: /{task.directory}<br/>{task.runtime} · {task.permission}
        {task.profile && <> · {task.profile}</>}{task.unavailable && <><br/>{task.unavailable}</>}{planError && <><br/>{planError}</>}
        {plan.length > 1 && <><br/>Order: {plan.map(item => item.label).join(" → ")}</>}</p>}
      <div className="cp-toolbar-group">
        <button className="cp-btn cp-btn-primary" disabled={!plan.length || busy || running} onClick={() => void run()}>Run task</button>
        {running && <button className="cp-btn" onClick={() => controller.current?.abort()}>Stop task</button>}
        <button className="cp-btn" onClick={() => { setDraft(project.files.find(file => file.name === TASK_FILE)?.content ?? JSON.stringify({ version: 1, tasks: { Validate: { profile: "test", workflow: { steps: [{ type: "diagnostics" }, { type: "build" }, { type: "test" }] } } } }, null, 2)); setEditing(true); }}>Edit tasks</button>
      </div>
    </>}
    {(error || discovery.error) && <p role="alert">{error || discovery.error}</p>}
    {result && <pre aria-live="polite">{result}</pre>}
  </section>;
}
