import postcss, { type AcceptedPlugin } from "postcss";
import postcssCalc from "postcss-calc";
import postcssCustomMedia from "postcss-custom-media";
import postcssNested from "postcss-nested";
import postcssSimpleVars from "postcss-simple-vars";
import {
  getVettedPlugin,
  MAX_PLUGIN_OUTPUT_BYTES,
  MAX_PLUGIN_SOURCE_BYTES,
  validatePluginEntry,
  type PlaygroundPluginEntry,
} from "./playgroundPlugins";

export interface PostcssTransformRequest {
  source: string;
  filename: string;
  plugins: PlaygroundPluginEntry[];
}

export interface PostcssTransformResponse {
  css?: string;
  error?: string;
}

const POSTCSS_FACTORIES: Record<string, (options: Record<string, unknown>) => AcceptedPlugin> = {
  "postcss/postcss-nested": options => postcssNested(options as Parameters<typeof postcssNested>[0]),
  "postcss/postcss-simple-vars": options => postcssSimpleVars(options as unknown as Parameters<typeof postcssSimpleVars>[0]),
  "postcss/postcss-calc": options => postcssCalc(options as Parameters<typeof postcssCalc>[0]),
  "postcss/postcss-custom-media": options => postcssCustomMedia(options as Parameters<typeof postcssCustomMedia>[0]),
};

function formatPostcssError(error: unknown, filename: string, pluginLabels: string[]): string {
  const err = error as { reason?: string; message?: string; line?: number; column?: number; plugin?: string };
  const location = err?.line ? `:${err.line}${err.column ? `:${err.column}` : ""}` : "";
  const pluginTag = err?.plugin ? ` (${err.plugin})` : pluginLabels.length ? ` (${pluginLabels.join(", ")})` : "";
  const message = err?.reason ?? err?.message ?? String(error ?? "PostCSS transformation failed.");
  return `${filename}${location} [PostCSS${pluginTag}]: ${message}`;
}

export async function transformPostcssWithPlugins(request: PostcssTransformRequest): Promise<string> {
  const { source, filename, plugins } = request;
  const encoder = new TextEncoder();
  if (encoder.encode(source).byteLength > MAX_PLUGIN_SOURCE_BYTES) {
    throw new Error(`${filename} [PostCSS]: Source exceeds the 1 MiB plugin processing limit.`);
  }
  const enabled = plugins.filter(entry => entry.enabled);
  if (!enabled.length) return source;

  const validated = enabled.map(entry => validatePluginEntry(entry, "postcss"));
  const pluginLabels: string[] = [];
  const instances: AcceptedPlugin[] = [];

  for (const entry of validated) {
    const def = getVettedPlugin(entry.pluginId);
    const factory = POSTCSS_FACTORIES[entry.pluginId];
    if (!def || !factory) {
      throw new Error(`${filename} [PostCSS: ${entry.pluginId}]: Plugin is unavailable in the browser runtime.`);
    }
    pluginLabels.push(def.label);
    instances.push(factory(entry.options));
  }

  try {
    const result = await postcss(instances).process(source, { from: filename, map: false });
    if (encoder.encode(result.css).byteLength > MAX_PLUGIN_OUTPUT_BYTES) {
      throw new Error(`${filename} [PostCSS]: Transformed output exceeds the 2 MiB plugin limit.`);
    }
    return result.css;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(`${filename} [PostCSS`)) throw error;
    throw new Error(formatPostcssError(error, filename, pluginLabels));
  }
}
