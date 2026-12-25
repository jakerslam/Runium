"use client";

import React from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";

interface BuildGraph {
  inputs: Array<{ path: string; bytes: number; imports: Array<{ path: string; external?: boolean; kind: string }> }>;
  outputs: Array<{ path: string; bytes: number }>;
}

interface EntryBuildResult {
  entry: string;
  status: string;
  durationMs: number;
  diagnostics: string[];
}

interface ExecutionRecord {
  id: string;
  startedAt: number;
  entryPoint: string;
  state: string;
  reason?: string;
  environment?: string;
  error?: string;
  output: Array<{ level: string; text: string }>;
}

export interface CodeStudioBuildExtrasProps {
  activeProject: SandboxProject;
  inspectedBuildGraph: BuildGraph | null;
  setInspectedBuildGraph: (graph: BuildGraph | null) => void;
  setFormatStatus: (status: string) => void;
  selectedBuildEntries: string[];
  setSelectedBuildEntries: React.Dispatch<React.SetStateAction<string[]>>;
  buildingEntries: boolean;
  setBuildingEntries: (busy: boolean) => void;
  entryBuildResults: EntryBuildResult[];
  setEntryBuildResults: (results: EntryBuildResult[]) => void;
  entryBuildNotice: string;
  setEntryBuildNotice: (notice: string) => void;
  entryBuildController: React.MutableRefObject<AbortController | null>;
  executions: ExecutionRecord[];
  onPreviewEntry: (entry: string) => void;
}

export function CodeStudioBuildExtras({
  activeProject,
  inspectedBuildGraph,
  setInspectedBuildGraph,
  setFormatStatus,
  selectedBuildEntries,
  setSelectedBuildEntries,
  buildingEntries,
  setBuildingEntries,
  entryBuildResults,
  setEntryBuildResults,
  entryBuildNotice,
  setEntryBuildNotice,
  entryBuildController,
  executions,
  onPreviewEntry,
}: CodeStudioBuildExtrasProps) {
  return (
    <details className="cp-history-panel cp-build-extras">
      <summary>Advanced build tools</summary>
      <details className="cp-history-panel"><summary>Inspect build dependency graph</summary>
        <button type="button" onClick={() => {
          setInspectedBuildGraph(null);
          void import("../../runtime/codeStudioBuild").then(({ buildStudioProject }) => buildStudioProject(activeProject))
            .then(result => { if (result.status === "complete") setInspectedBuildGraph(result.dependencyGraph); else setFormatStatus(result.diagnostics.join("; ")); })
            .catch((error: unknown) => setFormatStatus(String(error)));
        }}>Inspect current build</button>
        {inspectedBuildGraph && <><p>{inspectedBuildGraph.inputs.length} bundled inputs</p>
          {inspectedBuildGraph.inputs.map(input => <details key={input.path}><summary>{input.path} · {input.bytes} bytes</summary>
            {input.imports.map((item, index) => <p key={index}>{item.path} · {item.external ? "external" : item.kind}</p>)}
          </details>)}
          {inspectedBuildGraph.outputs.map(output => <p key={output.path}>Output: {output.path} · {output.bytes} bytes</p>)}
        </>}
      </details>
      <details className="cp-history-panel"><summary>Multiple entry builds</summary>
        {activeProject.files.filter(file => /\.[cm]?[jt]sx?$/.test(file.name) && !file.content.startsWith("data:")).map(file => <label key={file.id}>
          <input type="checkbox" checked={selectedBuildEntries.includes(file.name)} onChange={event => {
            const checked = event.target.checked;
            setSelectedBuildEntries(previous => checked ? [...previous, file.name] : previous.filter(name => name !== file.name));
          }} />{file.name}
        </label>)}
        <button type="button" disabled={buildingEntries || !selectedBuildEntries.length || selectedBuildEntries.length > 12} onClick={() => {
          entryBuildController.current?.abort();
          const controller = new AbortController();
          entryBuildController.current = controller;
          setBuildingEntries(true); setEntryBuildResults([]); setEntryBuildNotice("");
          void import("../../runtime/codeStudioBuild").then(({ buildStudioEntries }) => buildStudioEntries(activeProject, selectedBuildEntries, controller.signal))
            .then(results => { if (!controller.signal.aborted) setEntryBuildResults(results); })
            .catch((error: unknown) => { if (!controller.signal.aborted) setEntryBuildResults([{ entry: "Build", status: "failed", durationMs: 0, diagnostics: [String(error)] }]); })
            .finally(() => { if (entryBuildController.current === controller) { entryBuildController.current = null; setBuildingEntries(false); } });
        }}>Build selected entries</button>
        {buildingEntries && <button type="button" onClick={() => { entryBuildController.current?.abort(); setEntryBuildNotice("Build cancelled."); }}>Cancel entry builds</button>}
        {entryBuildNotice && <p role="status">{entryBuildNotice}</p>}
        {entryBuildResults.map(result => <p key={result.entry}>{result.entry} · {result.status} · {result.durationMs} ms {result.diagnostics.join("; ")}
          {result.status === "complete" && <button type="button" onClick={() => onPreviewEntry(result.entry)}>Preview {result.entry}</button>}
        </p>)}
      </details>
      <details className="cp-history-panel"><summary>Execution history ({executions.length})</summary>
        {executions.map(record => <details key={record.id}><summary>{new Date(record.startedAt).toLocaleTimeString()} · {record.entryPoint} · {record.state}</summary>
          <p>{record.id} · {record.reason ?? record.environment}</p>{record.error && <p>{record.error}</p>}
          {record.output.map((entry, index) => <pre key={index}>{entry.level}: {entry.text}</pre>)}
        </details>)}
      </details>
    </details>
  );
}
