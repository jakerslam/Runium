import { runIsolatedWorkerTask } from "../components/Utilities/playgroundPluginWorkerHost";

/** Solid JSX compilation is isolated from the editor and preview in browsers. */
export async function compileStudioSolid(source: string, filename: string): Promise<string> {
  if (typeof Worker === "undefined") return (await import("./codeStudioSolidCore")).compileStudioSolidCore(source, filename);
  const result = await runIsolatedWorkerTask<{ source: string; filename: string }, { code?: string; error?: string }>(
    () => new Worker(new URL("./codeStudioSolid.worker.ts", import.meta.url), { type: "module" }),
    { source, filename },
    { label: `Solid compiler (${filename})`, timeoutMs: 15_000 },
  );
  if (!result.code) throw new Error(`${filename} [Solid]: compiler produced no output.`);
  return result.code;
}
