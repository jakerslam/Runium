import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import type { ArchiveProgress } from "./codeStudioLargeArchive";
import { isSensitiveConfigPath } from "./codeStudioImportPolicy";
import { studioAlert, studioConfirm } from "../components/Utilities/RuniumDialog";

type State = ArchiveProgress | null;
let state: State = null;
let worker: Worker | null = null;
const listeners = new Set<() => void>();
export const subscribeArchiveDownload = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const getArchiveDownload = () => state;
function update(next: State) { state = next; listeners.forEach(listener => listener()); }

export function cancelArchiveDownload() {
  worker?.terminate();
  worker = null;
  update(null);
}

/** Publish a download only after the worker has completed the entire archive. */
export async function startArchiveDownload(name: string, files: SandboxProject["files"], folders: string[]) {
  if (worker) return;
  const excluded = files.filter(file => isSensitiveConfigPath(file.name)).length;
  if (excluded && !await studioConfirm(`This ZIP excludes ${excluded} secret configuration file(s). Your project remains unchanged.`, "Export source ZIP")) return;
  if (worker) return;
  const fail = (message: string) => {
    cancelArchiveDownload();
    void studioAlert(message + " Your project remains unchanged.");
  };
  try {
    const current = new Worker(new URL("./codeStudioArchive.worker.ts", import.meta.url), { type: "module" });
    worker = current;
    const chunks: ArrayBuffer[] = [];
    update({ completed: 0, total: files.length + folders.length });
    current.onmessage = (event: MessageEvent<{ type: string; bytes?: ArrayBuffer; completed?: number; total?: number; message?: string }>) => {
      if (worker !== current) return;
      const message = event.data;
      if (message.type === "chunk" && message.bytes) chunks.push(message.bytes);
      else if (message.type === "progress") update({ completed: message.completed ?? 0, total: message.total ?? 0 });
      else if (message.type === "error") fail(message.message ?? "Source ZIP failed.");
      else if (message.type === "done") {
        try {
          const url = URL.createObjectURL(new Blob(chunks, { type: "application/zip" }));
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = `${name.replace(/[^a-z0-9-_]+/gi, "-") || "sandbox"}.zip`;
          anchor.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
          cancelArchiveDownload();
        } catch (error) { fail(error instanceof Error ? error.message : "Download failed."); }
      }
    };
    current.onerror = () => fail("Source ZIP worker failed.");
    current.postMessage({ files, folders });
  } catch (error) { fail(error instanceof Error ? error.message : "Could not start source ZIP."); }
}
