"use client";

import { useRef, useState } from "react";
import { RuniumSelect } from "./RuniumSelect";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { NotebookKernelFrame, type NotebookKernelHandle } from "./NotebookKernelFrame";
import type { NotebookDataFile } from "./notebookModel";
import { applyPythonArtifacts, buildPythonProjectCode, collectPythonFigures, PYTHON_SCIENCE_PACKAGES, PythonResultCollector, type PythonProjectResult } from "../../runtime/codeStudioPython";

const EMPTY_FILES: NotebookDataFile[] = [];
export function CodeStudioPythonPanel({ project, onChange }: { project: SandboxProject; onChange: (project: SandboxProject) => void }) {
  const kernel = useRef<NotebookKernelHandle>(null);
  const collector = useRef(new PythonResultCollector());
  const original = useRef(project);
  const entries = project.files.filter(file => file.name.endsWith(".py") && !file.content.startsWith("data:"));
  const [entry, setEntry] = useState("");
  const [stdinText, setStdinText] = useState("");
  const [testEntry, setTestEntry] = useState("*");
  const testFiles = entries.filter(file => /(?:^|\/)test[^/]*\.py$/.test(file.name));
  const [packages, setPackages] = useState<string[]>([]);
  const [status, setStatus] = useState("Starting isolated kernel");
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PythonProjectResult | null>(null);
  const [error, setError] = useState("");
  const run = async (testMode = false) => {
    setError(""); setResult(null); setRunning(true);
    try {
      const selected = testMode ? testEntry : entry || entries[0]?.name;
      if (!selected) throw new Error("Create a test*.py file containing unittest cases first.");
      const code = buildPythonProjectCode(project, selected, packages, testMode);
      const normalizedInput = stdinText.replace(/\r\n?/g, "\n");
      const stdinLines = normalizedInput ? normalizedInput.split("\n") : [];
      if (stdinLines.at(-1) === "") stdinLines.pop();
      original.current = structuredClone(project);
      collector.current = new PythonResultCollector();
      const output = await kernel.current!.run(crypto.randomUUID(), code, "python", stdinLines);
      const failure = output.find(item => item.output_type === "error");
      if (failure?.output_type === "error") throw new Error(failure.evalue);
      setResult({ ...collector.current.result(), figures: collectPythonFigures(output) });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Python execution failed."); }
    finally { setRunning(false); }
  };
  return <section className="cp-dock-panel cp-history-panel" aria-label="Python project runtime">
    <header><strong>Python project</strong></header>
    <p>Runs locally in this browser with Pyodide. Runtime and selected packages download from jsDelivr.</p>
    {!entries.length && <p className="cp-python-empty-state">No Python entry file yet. Create a <code>.py</code> file in Files, then select it here to run.</p>}
    <label>Entry file <RuniumSelect disabled={!entries.length} value={entry || entries[0]?.name || ""} onChange={event => setEntry(event.target.value)}>
      {!entries.length && <option value="">Create a .py file first</option>}
      {entries.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </RuniumSelect></label>
    <details className="cp-python-packages"><summary>Scientific packages · {packages.length} selected</summary>
      <p>Selections load on the next run; only imported packages load into the current runtime.</p>
      <fieldset><legend>Available packages</legend>{PYTHON_SCIENCE_PACKAGES.map(name => <label key={name}>
        <input type="checkbox" checked={packages.includes(name)} onChange={event => setPackages(previous => event.target.checked ? [...previous, name] : previous.filter(item => item !== name))} /> {name}
      </label>)}</fieldset>
    </details>
    <label>Program input (one line per input() call)<textarea value={stdinText} maxLength={100000} onChange={event => setStdinText(event.target.value)} placeholder="One response per line" /></label>
    <p className="cp-python-status" role="status"><span className={`cp-python-status-dot ${ready ? "is-ready" : running ? "is-running" : ""}`} aria-hidden="true" />{running ? "Running" : ready ? "Ready" : status}</p>
    <div className="cp-python-actions"><button type="button" className="cp-btn cp-btn-primary" disabled={!ready || running || !entries.length} onClick={() => { void run(); }}>Run Python</button>
      <button type="button" className="cp-btn" disabled={running} onClick={() => { kernel.current?.restart("Kernel restarted."); setResult(null); setError(""); }}>Restart kernel</button>
    </div>
    <label>Test suite <RuniumSelect value={testEntry} onChange={event => setTestEntry(event.target.value)}>
      <option value="*">All test files</option>{testFiles.map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
    </RuniumSelect></label>
    <button type="button" className="cp-btn" disabled={!ready || running || !testFiles.length || testEntry !== "*" && !testFiles.some(file => file.name === testEntry)} onClick={() => { void run(true); }}>Run unittest</button>
    <button type="button" className="cp-btn" disabled={!running} onClick={() => { kernel.current?.restart("Execution cancelled."); }}>Cancel</button>
    {error && <p role="alert">{error}</p>}
    {result && <><pre>{result.stdout}{result.stderr}{result.error ?? ""}</pre>
      {result.figures?.map((figure, index) => <figure key={`${index}:${figure.slice(0, 16)}`}><img src={`data:image/png;base64,${figure}`} alt={`Python figure ${index + 1}`} style={{ maxWidth: "100%", height: "auto" }} /></figure>)}
      {result.tests && <p role="status">{result.tests.filter(test => test.passed).length} passed · {result.tests.filter(test => !test.passed && !test.skipped).length} failed · {result.tests.filter(test => test.skipped).length} skipped</p>}
      {result.tests?.map(test => <div key={test.name}>{test.skipped ? "SKIP" : test.passed ? "PASS" : "FAIL"} · {test.name} · {test.durationMs}ms{test.error && <pre>{test.error}</pre>}</div>)}
      {result.artifacts.map(artifact => <p key={artifact.path}><code>{artifact.path}</code></p>)}
      {result.artifacts.length > 0 && <button type="button" className="cp-btn" onClick={() => {
        try { onChange(applyPythonArtifacts(project, original.current, result.artifacts)); setResult(null); }
        catch (cause) { setError(cause instanceof Error ? cause.message : "Could not apply artifacts."); }
      }}>Apply generated files</button>}
    </>}
    <NotebookKernelFrame ref={kernel} notebookId={project.id} files={EMPTY_FILES} timeoutMs={120_000}
      onStatus={(state, detail) => { setStatus(detail ?? state); setReady(state === "idle" || state === "ready"); }}
      onStream={(_id, name, text) => { if (name === "stdout") collector.current.add(text); }}
      onRestart={reason => setStatus(reason)} />
  </section>;
}
