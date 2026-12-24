import type { ConsoleEntry, SandboxProject } from "./codePlaygroundHelpers";

export type PreviewFailureReport = {
  version: 1;
  id: string;
  capturedAt: string;
  project: string;
  phase: "prepare" | "compile" | "runtime";
  selectedEntry: string | null;
  manifest: { path: string; language: string; characters: number }[];
  compilerErrors: string[];
  dependencyErrors: string[];
  consoleMessages: ConsoleEntry[];
  runtimeExceptions: string[];
  renderedIframe: { html: string; previousPreview: boolean } | null;
};

export function makePreviewFailureReport(project: SandboxProject, details: {
  selectedEntry?: string; phase: PreviewFailureReport["phase"]; compilerErrors?: string[];
  dependencyErrors?: string[]; consoleMessages: ConsoleEntry[]; runtimeExceptions?: string[];
}): PreviewFailureReport {
  const bounded = (values: string[] = []) => values.slice(-100).map(value => value.slice(0, 16000));
  return {
    version: 1, id: crypto.randomUUID(), capturedAt: new Date().toISOString(), project: project.name,
    phase: details.phase, selectedEntry: details.selectedEntry ?? null,
    manifest: project.files.map(file => ({ path: file.name, language: file.lang, characters: file.content.length })),
    compilerErrors: bounded(details.compilerErrors), dependencyErrors: bounded(details.dependencyErrors),
    consoleMessages: details.consoleMessages.slice(-50).map(entry => ({ ...entry, text: entry.text.slice(0, 16000) })),
    runtimeExceptions: bounded(details.runtimeExceptions), renderedIframe: null,
  };
}
