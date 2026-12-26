import React from "react";
import type { SandboxProject, IdeFile } from "./codePlaygroundHelpers";
import { loadProjectSnapshots, saveProjectSnapshot, type SandboxSnapshot } from "./codePlaygroundStorage";
import { StudioArchitectureDialog } from "./StudioArchitectureDialog";
import { StudioFileHistoryDialog } from "./StudioFileHistoryDialog";
import type { PythonAgentHandle } from "./CodeStudioPythonAgent";
import type { WorkflowHost } from "../../runtime/studioWorkflows";
import type { StudioLanguageResult } from "./codeStudioTypeScriptService";

export function StudioSymbolLocations({ locations, close, navigate }: {
  locations: NonNullable<StudioLanguageResult["locations"]>;
  close(): void; navigate(location: NonNullable<StudioLanguageResult["locations"]>[number]): void;
}) {
  if (!locations.length) return null;
  return <section className="cp-capability-panel" aria-label="Symbol locations">
    <header><strong>Symbol locations</strong><button type="button" className="cp-btn" onClick={close}>Close</button></header>
    {locations.map((location, index) => <button type="button" className="cp-btn" key={index} onClick={() => navigate(location)}>
      {location.name ?? location.fileName} · {location.line}:{location.column}</button>)}
  </section>;
}

export function workspaceWorkflowHost(host: Omit<WorkflowHost, "python">, python: React.RefObject<PythonAgentHandle | null>): WorkflowHost {
  return { ...host, python: async (project, path, test, signal) => {
    if (!python.current) throw new Error("Python host unavailable.");
    return python.current.run(project, path, test, signal);
  } };
}

export function StudioPowerDialogs({ project, file, snapshots, architecture, history, librariesUrl, closeArchitecture, closeHistory, currentProject, update, refreshSnapshots, navigate }: {
  project: SandboxProject; file: IdeFile; snapshots: SandboxSnapshot[];
  architecture: boolean; history: boolean; librariesUrl: string;
  closeArchitecture(): void; closeHistory(): void;
  currentProject(): SandboxProject | undefined;
  update(fn: (project: SandboxProject) => SandboxProject): void;
  refreshSnapshots(snapshots: SandboxSnapshot[]): void;
  navigate(id: string, offset: number): void;
}) {
  return <>
    {history && <StudioFileHistoryDialog file={file} snapshots={snapshots} close={closeHistory}
      restore={async (content, expected) => {
        await saveProjectSnapshot(project, true, { label: "Before restoring " + file.name, kind: "recovery", always: true });
        const current = currentProject();
        if (current?.id !== project.id || current.files.find(item => item.id === file.id)?.content !== expected) throw new Error("File changed. Open history again.");
        update(next => next.id !== project.id ? next : { ...next, files: next.files.map(item => item.id === file.id && item.content === expected ? { ...item, content } : item) });
        refreshSnapshots(await loadProjectSnapshots(project.id));
      }}/>}
    {architecture && <StudioArchitectureDialog project={project} initialFile={file.name} librariesUrl={librariesUrl} close={closeArchitecture}
      openFile={(id, line = 1) => {
        const source = project.files.find(item => item.id === id);
        if (source) navigate(id, source.content.split("\n").slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0));
      }}/>}
  </>;
}
