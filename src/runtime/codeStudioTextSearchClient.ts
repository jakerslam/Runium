import { languageFileDelta } from "../components/Utilities/codeStudioLanguageSync";
import type { TypeScriptProjectFile } from "../components/Utilities/codeStudioTypeScriptService";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { StudioSearchOptions, StudioSearchResult } from "./codeStudioProjectSearch";

type Match = Omit<StudioSearchResult, "file"> & { fileId: string };
type Pending = { files: Map<string, SandboxProject["files"][number]>; resolve: (value: StudioSearchResult[]) => void; reject: (error: Error) => void; cleanup: () => void };
let worker: Worker | undefined;
let sent: Map<string, TypeScriptProjectFile> | null = null;
let sequence = 0;
const pending = new Map<number, Pending>();

function stop(error: Error) {
  worker?.terminate();
  worker = undefined;
  sent = null;
  for (const request of pending.values()) { request.cleanup(); request.reject(error); }
  pending.clear();
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./codeStudioSearch.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<{ id: number; matches?: Match[]; error?: string }>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    request.cleanup();
    if (event.data.error) { request.reject(new Error(event.data.error)); return; }
    request.resolve((event.data.matches ?? []).flatMap(({ fileId, ...match }) => {
      const file = request.files.get(fileId);
      return file ? [{ ...match, file }] : [];
    }));
  };
  worker.onerror = event => stop(new Error(event.message || "Search worker failed."));
  return worker;
}

/** Literal searches run off the UI thread. Only changed file bodies cross the worker boundary. */
export function runStudioTextSearch(project: SandboxProject, options: StudioSearchOptions, signal: AbortSignal): Promise<StudioSearchResult[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error("Search cancelled.")); return; }
    const id = ++sequence;
    const abort = () => stop(new Error("Search cancelled."));
    const timer = window.setTimeout(() => stop(new Error("Search exceeded the time limit. Narrow the search.")), 15000);
    const cleanup = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); };
    signal.addEventListener("abort", abort, { once: true });
    pending.set(id, { files: new Map(project.files.map(file => [file.id, file])), resolve, reject, cleanup });
    try {
      const target = getWorker();
      const { delta, next } = languageFileDelta(project.files, sent);
      target.postMessage({ id, sync: delta, options });
      sent = next;
    } catch (error) { stop(error instanceof Error ? error : new Error("Search could not start.")); }
  });
}
