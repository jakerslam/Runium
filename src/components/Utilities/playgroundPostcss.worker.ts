import { lockdownPluginWorkerGlobals } from "./playgroundPluginWorkerHost";
import { transformPostcssWithPlugins, type PostcssTransformRequest } from "./playgroundPostcssCore";

lockdownPluginWorkerGlobals(self as unknown as Record<string, unknown>);

self.onmessage = async (event: MessageEvent<PostcssTransformRequest>) => {
  try {
    const css = await transformPostcssWithPlugins(event.data);
    self.postMessage({ css });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
