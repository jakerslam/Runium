import { runIsolatedWorkerTask } from "./playgroundPluginWorkerHost";
import { DEFAULT_PLUGIN_TIMEOUT_MS, type PlaygroundPluginEntry } from "./playgroundPlugins";
import { transformPostcssWithPlugins, type PostcssTransformRequest, type PostcssTransformResponse } from "./playgroundPostcssCore";

export interface PostcssRunnerOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

export async function runPlaygroundPostcssPlugins(
  source: string,
  filename: string,
  plugins: PlaygroundPluginEntry[],
  options: PostcssRunnerOptions = {},
): Promise<string> {
  const enabled = plugins.filter(entry => entry.enabled);
  if (!enabled.length) return source;
  options.signal?.throwIfAborted();

  if (typeof Worker !== "undefined") {
    const response = await runIsolatedWorkerTask<PostcssTransformRequest, PostcssTransformResponse>(
      () => new Worker(new URL("./playgroundPostcss.worker.ts", import.meta.url), { type: "module" }),
      { source, filename, plugins: enabled },
      { timeoutMs: options.timeoutMs ?? DEFAULT_PLUGIN_TIMEOUT_MS, signal: options.signal, label: "PostCSS plugin processing" },
    );
    return response.css ?? source;
  }

  return transformPostcssWithPlugins({ source, filename, plugins: enabled });
}
