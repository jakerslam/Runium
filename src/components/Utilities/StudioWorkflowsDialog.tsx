"use client";
import React, { useEffect, useRef, useState } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { writeProjectText } from "../../runtime/codeStudioFilesystem";
import { defaultWorkflows, readWorkflows, StudioWorkflows, WORKFLOW_FILE, workflowConfigSchema, type WorkflowHost, type WorkflowRun } from "../../runtime/studioWorkflows";
import { StudioDevelopmentTasks } from "./StudioDevelopmentTasks";
import { PopupHeader } from "./PopupHeader";
import "./studioWorkflowsDialog.css";
import type { NativeRuntimeController } from "./useNativeRuntime";
import { recentWorkflowRuns, rememberWorkflowRun } from "../../runtime/studioWorkflowHistory";
import type { StudioWorkflow } from "../../runtime/studioWorkflows";

export function StudioWorkflowsDialog({ project, host, update, close, native, showTasks = false }: {
  project: SandboxProject; host: WorkflowHost;
  native: NativeRuntimeController;
  showTasks?: boolean;
  update(fn: (project: SandboxProject) => SandboxProject): void; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const hostRef = useRef(host); hostRef.current = host;
  const engine = useRef<StudioWorkflows | null>(null);
  if (!engine.current) engine.current = new StudioWorkflows({
    diagnostics: () => hostRef.current.diagnostics(),
    preview: stop => hostRef.current.preview(stop),
    previewStatus: () => hostRef.current.previewStatus(),
    python: (...args) => hostRef.current.python(...args),
    checkpoint: () => hostRef.current.checkpoint(),
  });
  const [draft, setDraft] = useState(() => project.files.find(f => f.name === WORKFLOW_FILE)?.content ?? JSON.stringify(defaultWorkflows, null, 2));
  const [editing, setEditing] = useState(false);
  const [run, setRun] = useState<WorkflowRun | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [nativeRunning, setNativeRunning] = useState(false);
  const [recent, setRecent] = useState(() => recentWorkflowRuns(project.id));
  const lastStart = useRef<(() => WorkflowRun) | null>(null);
  let names: string[] = [];
  try { names = Object.keys(readWorkflows(project).workflows); } catch { /* edit to repair */ }
  const name = names.includes(selected) ? selected : names[0] ?? "";
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const current = engine.current;
    return () => { current?.close(); element?.close(); };
  }, []);
  useEffect(() => {
    if (run?.status !== "running") return;
    const timer = window.setInterval(() => {
      try { setRun(engine.current!.status(run.id)); } catch { /* closed */ }
    }, 150);
    return () => clearInterval(timer);
  }, [run?.id, run?.status]);
  useEffect(() => {
    if (run && run.status !== "running") {
      rememberWorkflowRun(project.id, run);
      setRecent(recentWorkflowRuns(project.id));
    }
  }, [project.id, run]);
  const startDefinition = (label: string, workflow: StudioWorkflow) => {
    lastStart.current = () => engine.current!.startDefinition(project, label, workflow);
    setRun(lastStart.current());
  };
  const start = () => {
    try { setError(""); startDefinition(name, readWorkflows(project).workflows[name]!); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Workflow failed."); }
  };
  const save = () => {
    try {
      workflowConfigSchema.parse(JSON.parse(draft));
      const original = project.files.find(f => f.name === WORKFLOW_FILE)?.content;
      update(current => {
        if (current.files.find(f => f.name === WORKFLOW_FILE)?.content !== original) throw new Error("Workflow file changed. Reopen the editor.");
        return writeProjectText(current, WORKFLOW_FILE, draft);
      });
      setEditing(false); setError("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Invalid workflow configuration."); }
  };
  return <dialog ref={dialog} className="runium-workflows-dialog" aria-label="Development workflows" onCancel={event => { event.preventDefault(); close(); }}>
    <PopupHeader title="Development workflows" onClose={close} closeLabel="Close workflows" />
    <p>Run reusable, project-local development steps.</p>
    <details open={showTasks || undefined}>
      <summary>Discover and configure development tasks</summary>
      <StudioDevelopmentTasks project={project} update={update}
        native={{ scripts: native.inspection?.scripts ?? {}, ready: native.active && native.workspace && Boolean(native.inspection) }}
        execute={native.executeTask} busy={run?.status === "running" || nativeRunning} onRunning={setNativeRunning}
        runBrowser={startDefinition}/>
    </details>
    {!editing ? <>
      <label>Workflow <select value={name} onChange={e => setSelected(e.target.value)}>{names.map(n => <option key={n}>{n}</option>)}</select></label>
      <div className="cp-toolbar-group">
        <button type="button" className="cp-btn cp-btn-primary" disabled={!name || run?.status === "running" || nativeRunning} onClick={start}>Run workflow</button>
        {run?.status === "running" && <button type="button" className="cp-btn" onClick={() => engine.current!.cancel(run.id)}>Cancel run</button>}
        <button type="button" className="cp-btn" onClick={() => { setDraft(project.files.find(f => f.name === WORKFLOW_FILE)?.content ?? JSON.stringify(defaultWorkflows, null, 2)); setEditing(true); }}>Edit configuration</button>
      </div>
    </> : <>
      <label>{WORKFLOW_FILE}<textarea value={draft} onChange={e => setDraft(e.target.value)} rows={14} spellCheck={false} /></label>
      <div className="cp-toolbar-group"><button type="button" className="cp-btn cp-btn-primary" onClick={save}>Save configuration</button><button type="button" className="cp-btn" onClick={() => { setEditing(false); setError(""); }}>Cancel edit</button></div>
    </>}
    {error && <p role="alert">{error}</p>}
    {run && <section aria-live="polite"><strong>{run.name} · {run.status}</strong><ol>{run.steps.map((s, i) => <li key={i}><details><summary>{s.type} · {s.status} · {s.durationMs} ms</summary><pre>{s.error ?? JSON.stringify(s.output, null, 2)}</pre></details></li>)}</ol>
      {run.status !== "running" && <button className="cp-btn" onClick={() => { try { setRun(lastStart.current!()); } catch (reason) { setError(String(reason)); } }}>Run again</button>}
    </section>}
    {recent.some(item => item.id !== run?.id) && <details><summary>Recent workflow results</summary>{recent.filter(item => item.id !== run?.id).map(item => <details key={item.id}>
      <summary>{item.name} · {item.status}</summary>
      {item.steps.map((step, index) => <details key={index}><summary>{step.type} · {step.status} · {step.durationMs} ms</summary><pre>{step.error ?? JSON.stringify(step.output, null, 2)}</pre></details>)}
    </details>)}</details>}
  </dialog>;
}
