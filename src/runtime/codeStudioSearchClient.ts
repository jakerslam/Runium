import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { StudioSearchOptions, StudioSearchResult } from "./codeStudioProjectSearch";

export function runStudioRegex(project: SandboxProject, options: StudioSearchOptions, signal: AbortSignal,
  replacement?: string, fileId?: string): Promise<StudioSearchResult[] | SandboxProject> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error("Search cancelled.")); return; }
    let worker = new Worker(new URL("./codeStudioSearch.worker.ts", import.meta.url), { type: "module" });
    let retried = false;
    const finish = (error?: Error, value?: StudioSearchResult[] | SandboxProject) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
      if (error) reject(error); else resolve(value!);
    };
    const abort = () => finish(new Error("Search cancelled."));
    const timer = setTimeout(() => finish(new Error("Regular expression exceeded the time limit. Simplify the expression.")), 1500);
    signal.addEventListener("abort", abort, { once: true });
    const start = () => {
      worker.onmessage = event => event.data.ok ? finish(undefined, event.data.value) : finish(new Error(event.data.error));
      worker.onerror = () => {
        if (retried || signal.aborted) { finish(new Error("Search worker failed. Retry the search.")); return; }
        retried = true;
        worker.terminate();
        worker = new Worker(new URL("./codeStudioSearch.worker.ts", import.meta.url), { type: "module" });
        start();
      };
      worker.postMessage({ project, options, replacement, fileId });
    };
    start();
  });
}
