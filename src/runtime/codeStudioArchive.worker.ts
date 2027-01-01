import { writeStudioLargeArchive } from "./codeStudioLargeArchive";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

self.onmessage = async (event: MessageEvent<{ files: SandboxProject["files"]; folders: string[] }>) => {
  let chunks: Uint8Array[] = [], length = 0, lastProgress = 0;
  const flush = () => {
    if (!length) return;
    const combined = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { combined.set(chunk, offset); offset += chunk.length; }
    self.postMessage({ type: "chunk", bytes: combined.buffer }, { transfer: [combined.buffer] });
    chunks = []; length = 0;
  };
  try {
    await writeStudioLargeArchive(event.data.files, event.data.folders, chunk => {
      chunks.push(chunk.slice()); length += chunk.length;
      if (length >= 1024 * 1024) flush();
    }, value => {
      if (value.completed === value.total || value.completed - lastProgress >= 32) {
        lastProgress = value.completed;
        self.postMessage({ type: "progress", ...value });
      }
    });
    flush();
    self.postMessage({ type: "done" });
  } catch (error) {
    self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Source ZIP failed." });
  }
};
