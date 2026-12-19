import { transformBabelWithPluginsSync, type BabelTransformRequest, type BabelTransformResponse } from "./playgroundBabelCore";
import { runIsolatedWorkerTask } from "./playgroundPluginWorkerHost";
import { DEFAULT_PLUGIN_TIMEOUT_MS, type PlaygroundPluginEntry } from "./playgroundPlugins";

export interface BabelRunnerOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function runPlaygroundBabelPlugins(
  source: string,
  filename: string,
  plugins: PlaygroundPluginEntry[],
  options: BabelRunnerOptions = {},
): Promise<string> {
  const enabled = plugins.filter(entry => entry.enabled);
  if (!enabled.length) return source;
  options.signal?.throwIfAborted();

  if (typeof Worker !== "undefined") {
    const response = await runIsolatedWorkerTask<BabelTransformRequest, BabelTransformResponse>(
      () => new Worker(new URL("./playgroundBabel.worker.ts", import.meta.url), { type: "module" }),
      { source, filename, plugins: enabled },
      { timeoutMs: options.timeoutMs ?? DEFAULT_PLUGIN_TIMEOUT_MS, signal: options.signal, label: "Babel plugin processing" },
    );
    return response.code ?? source;
  }

  return transformBabelWithPluginsSync({ source, filename, plugins: enabled });
}
