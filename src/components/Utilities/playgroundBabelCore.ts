import * as BabelNamespace from "@babel/standalone";
import {
  getVettedPlugin,
  MAX_PLUGIN_OUTPUT_BYTES,
  MAX_PLUGIN_SOURCE_BYTES,
  validatePluginEntry,
  type PlaygroundPluginEntry,
} from "./playgroundPlugins";

function resolveBabel(): typeof import("@babel/standalone") {
  const ns = BabelNamespace as unknown as {
    default?: typeof import("@babel/standalone");
    transform?: unknown;
  };
  if (typeof ns.transform === "function") return BabelNamespace as unknown as typeof import("@babel/standalone");
  if (ns.default && typeof ns.default.transform === "function") return ns.default;
  const globalBabel = (globalThis as unknown as { Babel?: typeof import("@babel/standalone") }).Babel;
  if (globalBabel && typeof globalBabel.transform === "function") return globalBabel;
  throw new Error("Babel standalone runtime failed to load.");
}

export interface BabelTransformRequest {
  source: string;
  filename: string;
  plugins: PlaygroundPluginEntry[];
}

export interface BabelTransformResponse {
  code?: string;
  error?: string;
}

function cleanBabelPluginOptions(pluginId: string, options: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = { ...options };
  if (pluginId === "babel/transform-react-jsx") {
    if (!cleaned.pragma) delete cleaned.pragma;
    if (!cleaned.pragmaFrag) delete cleaned.pragmaFrag;
  }
  if (pluginId === "babel/proposal-pipeline-operator" && cleaned.proposal !== "hack") {
    delete cleaned.topicToken;
  }
  return cleaned;
}

function formatBabelError(error: unknown, filename: string, pluginLabels: string[]): string {
  const err = error as { message?: string; loc?: { line?: number; column?: number } };
  const line = err?.loc?.line;
  const col = typeof err?.loc?.column === "number" ? err.loc.column + 1 : undefined;
  const location = line ? `:${line}${col ? `:${col}` : ""}` : "";
  const pluginInfo = pluginLabels.length ? ` [Babel: ${pluginLabels.join(", ")}]` : " [Babel]";
  const rawMessage = err?.message ?? String(error ?? "Babel transformation failed.");
  // Strip redundant leading filename that Babel sometimes prepends
  const stripped = rawMessage.replace(new RegExp(`^/?${filename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:\\s*`), "");
  return `${filename}${location}${pluginInfo}: ${stripped}`;
}

export function transformBabelWithPluginsSync(request: BabelTransformRequest): string {
  const { source, filename, plugins } = request;
  const encoder = new TextEncoder();
  if (encoder.encode(source).byteLength > MAX_PLUGIN_SOURCE_BYTES) {
    throw new Error(`${filename} [Babel]: Source exceeds the 1 MiB plugin processing limit.`);
  }
  const enabled = plugins.filter(entry => entry.enabled);
  if (!enabled.length) return source;

  const validated = enabled.map(entry => validatePluginEntry(entry, "babel"));
  const pluginLabels: string[] = [];
  const babelPlugins: Array<string | [string, Record<string, unknown>]> = [];

  const isTsx = /\.tsx$/i.test(filename);
  const isTs = /\.[cm]?ts$/i.test(filename);
  const isJsx = /\.jsx$/i.test(filename);
  const hasReactJsx = validated.some(entry => entry.pluginId === "babel/transform-react-jsx");

  if ((isTsx || isJsx) && !hasReactJsx) {
    babelPlugins.push("syntax-jsx");
  }
  if (isTs || isTsx) {
    babelPlugins.push(["syntax-typescript", { isTSX: isTsx }]);
  }

  const Babel = resolveBabel();
  for (const entry of validated) {
    const def = getVettedPlugin(entry.pluginId);
    if (!def || !def.babelPluginName || !Babel.availablePlugins[def.babelPluginName]) {
      throw new Error(`${filename} [Babel: ${entry.pluginId}]: Plugin is unavailable in the browser runtime.`);
    }
    pluginLabels.push(def.label);
    const cleaned = cleanBabelPluginOptions(entry.pluginId, entry.options);
    babelPlugins.push(Object.keys(cleaned).length ? [def.babelPluginName, cleaned] : def.babelPluginName);
  }

  try {
    const result = Babel.transform(source, {
      filename,
      plugins: babelPlugins,
      sourceMaps: false,
      configFile: false,
      babelrc: false,
    });
    const code = result?.code ?? source;
    if (encoder.encode(code).byteLength > MAX_PLUGIN_OUTPUT_BYTES) {
      throw new Error(`${filename} [Babel]: Transformed output exceeds the 2 MiB plugin limit.`);
    }
    return code;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith(`${filename} [Babel`)) throw error;
    throw new Error(formatBabelError(error, filename, pluginLabels));
  }
}
