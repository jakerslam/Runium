"use client";

import { useEffect, useRef, useState } from "react";
import { RuniumSelect } from "./RuniumSelect";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { createStudioTestReport, runStudioTests, type StudioTestProgress, type StudioTestResult } from "./codeStudioTests";
import { discoverStudioTests } from "../../runtime/codeStudioTestDiscovery";
import { CircleStop, Play, RotateCw } from "lucide-react";
import { PanelIconButton, PanelToolbar } from "./CodeStudioPanelPrimitives";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";

export function CodeStudioTestsPanel({ project, onLocation, onCreateTestFile, onAskVibe }: { project: SandboxProject; onLocation: (location: { fileName: string; line: number; column: number }) => void; onCreateTestFile?: () => void; onAskVibe?: (result: StudioTestResult, revision: string) => void }) {
  const entries = discoverStudioTests(project);
  const [entry, setEntry] = useState("");
  const [results, setResults] = useState<StudioTestResult[] | null>(null);
  const [report, setReport] = useState<ReturnType<typeof createStudioTestReport> | null>(null);
  const [revision, setRevision] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<StudioTestProgress | null>(null);
  const [watch, setWatch] = useState(false);
  const [testFilter, setTestFilter] = useState("");
  const controller = useRef<AbortController | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  const runSequence = useRef(0);
  useEffect(() => () => controller.current?.abort(), []);
  const run = async (nameFilter = testFilter) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const sequence = ++runSequence.current;
    setBusy(true); setError(""); setResults(null); setReport(null); setProgress(null);
    const startedAt = Date.now();
    try {
      const snapshot = projectRef.current;
      const revision = await studioProjectRevisionId(snapshot);
      if (current.signal.aborted) return;
      const results = await runStudioTests(snapshot, entry || "*", current.signal, nameFilter, update => {
        if (sequence === runSequence.current && !current.signal.aborted) setProgress(update);
      });
      if (sequence !== runSequence.current || current.signal.aborted) return;
      setResults(results); setRevision(revision); setReport(createStudioTestReport(project.id, results, startedAt, Date.now()));
    }
    catch (cause) { if (sequence === runSequence.current && !current.signal.aborted) setError(cause instanceof Error ? cause.message : "Test run failed."); }
    finally { if (sequence === runSequence.current) { setBusy(false); controller.current = null; } }
  };
  useEffect(() => {
    if (!watch || !entries.length) return;
    // Cancel stale work immediately; debounce compilation until edits settle.
    controller.current?.abort();
    ++runSequence.current;
    setBusy(false);
    const timer = window.setTimeout(() => { void run(); }, 500);
    return () => window.clearTimeout(timer);
    // Project identity changes only when the authoritative project changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch, project.files, project.browserPackageLock, entry]);
  return <section className="cp-dock-panel cp-tests-panel" aria-label="Project tests">
    <header><strong>Project tests</strong><PanelToolbar className="cp-tests-toolbar" label="Test controls">
      <PanelIconButton label="Run tests" disabled={busy || !entries.length} onClick={() => { void run(); }}><Play size={14} /></PanelIconButton>
      <PanelIconButton label="Stop tests" disabled={!busy && !watch} onClick={() => { setWatch(false); controller.current?.abort(); }}><CircleStop size={14} /></PanelIconButton>
      <label><input type="checkbox" checked={watch} disabled={!entries.length} onChange={event => setWatch(event.target.checked)} />Watch</label>
      <PanelIconButton label="Refresh tests" disabled={!entries.length} onClick={() => { void run(); }}><RotateCw size={14} /></PanelIconButton>
    </PanelToolbar></header>
    <label className="cp-tests-file">Test file <RuniumSelect value={entry} onChange={event => setEntry(event.target.value)}>
      <option value="">{entries.length ? "All test files" : "Create a .test.ts or .spec.js file"}</option>
      {entries.map(file => <option key={file.fileId} value={file.path}>{file.path}</option>)}
    </RuniumSelect></label>
    <input type="search" aria-label="Filter tests" placeholder="Filter tests" value={testFilter} onChange={event => setTestFilter(event.target.value)} disabled={!entries.length} />
    {entries.length > 0 && <p className="cp-tests-help">Runs local JavaScript and TypeScript tests in isolation. Network access is disabled.</p>}
    {!entries.length && <div className="cp-tests-empty"><p>No test files found. Add a <code>.test.ts</code> or <code>.spec.js</code> file to this project.</p>{onCreateTestFile && <button type="button" className="cp-btn" onClick={onCreateTestFile}>Create test file</button>}</div>}
    {busy && <p role="status">{progress ? `Running ${progress.completed} of ${progress.total}${progress.latest ? ` · ${progress.latest}` : ""}` : "Preparing tests…"}</p>}
    {error && <p role="alert">{error}</p>}
    {results && <><p role="status">{results.filter(item => item.passed && !item.skipped).length} passed · {results.filter(item => !item.passed && !item.skipped).length} failed{results.some(item => item.skipped) ? ` · ${results.filter(item => item.skipped).length} skipped` : ""}</p>
      {report && <button type="button" className="cp-btn" onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = "code-studio-test-report.json"; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Export JSON report</button>}
      <div className="cp-tests-results">{results.filter(item => !testFilter || item.name.toLowerCase().includes(testFilter.toLowerCase())).map((item, index) => <article className={`cp-test-result ${item.passed ? "is-passed" : item.skipped ? "is-skipped" : "is-failed"}`} key={index}>
        <div><span aria-hidden="true">{item.skipped ? "○" : item.passed ? "✓" : "×"}</span><strong>{item.name}</strong><small>{item.durationMs ?? 0} ms</small></div>
        <div className="cp-test-result-actions"><button type="button" className="cp-btn" disabled={busy || !item.id || item.skipped} onClick={() => { void run(item.id); }}>Rerun</button>
          {!item.skipped && onAskVibe && <button type="button" className="cp-btn" onClick={() => onAskVibe(item, revision)}>Share result with Vibe Code</button>}
          {item.location && <button type="button" className="cp-btn" onClick={() => item.location && onLocation(item.location)}>{item.location.fileName}:{item.location.line}</button>}</div>
        {item.error && <details><summary>Failure details</summary><pre>{item.error}</pre></details>}</article>)}</div></>}
  </section>;
}
