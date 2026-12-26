import React from "react";
import type { SandboxProject, IdeFile } from "./codePlaygroundHelpers";
import { loadProjectSnapshots, saveProjectSnapshot, type SandboxSnapshot } from "./codePlaygroundStorage";
import { StudioArchitectureDialog } from "./StudioArchitectureDialog";
import { StudioFileHistoryDialog } from "./StudioFileHistoryDialog";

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
