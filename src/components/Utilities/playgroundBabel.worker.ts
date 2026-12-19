import { transformBabelWithPluginsSync, type BabelTransformRequest } from "./playgroundBabelCore";
import { lockdownPluginWorkerGlobals } from "./playgroundPluginWorkerHost";

lockdownPluginWorkerGlobals(self as unknown as Record<string, unknown>);

self.onmessage = (event: MessageEvent<BabelTransformRequest>) => {
  try {
    const code = transformBabelWithPluginsSync(event.data);
    self.postMessage({ code });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
