import { lockdownPluginWorkerGlobals } from "../components/Utilities/playgroundPluginWorkerHost";

self.onmessage = async (event: MessageEvent<{ source: string; filename: string }>) => {
  try {
    // Babel's published dependency reads process.env during import. Keep this shim worker-local.
    Object.defineProperty(self, "process", { value: { env: { NODE_ENV: "production" } }, configurable: false });
    lockdownPluginWorkerGlobals(self as unknown as Record<string, unknown>);
    const { compileStudioSolidCore } = await import("./codeStudioSolidCore");
    const code = await compileStudioSolidCore(event.data.source, event.data.filename);
    self.postMessage({ code });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
