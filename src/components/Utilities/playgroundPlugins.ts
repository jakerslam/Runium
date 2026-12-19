import { z } from "zod";

export type PlaygroundPluginKind = "babel" | "postcss";

export interface PlaygroundPluginEntry {
  id: string;
  pluginId: string;
  enabled: boolean;
  options: Record<string, unknown>;
}

export interface PlaygroundPluginConfig {
  babel: PlaygroundPluginEntry[];
  postcss: PlaygroundPluginEntry[];
}

export const DEFAULT_PLAYGROUND_PLUGINS: PlaygroundPluginConfig = {
  babel: [],
  postcss: [],
};

export const MAX_PLUGINS_PER_PIPELINE = 20;
export const MAX_PLUGIN_SOURCE_BYTES = 1024 * 1024;
export const MAX_PLUGIN_OUTPUT_BYTES = 2 * 1024 * 1024;
export const DEFAULT_PLUGIN_TIMEOUT_MS = 5000;

export type PluginOptionDescriptor =
  | { key: string; label: string; type: "boolean" }
  | { key: string; label: string; type: "select"; choices: { value: string; label: string }[] }
  | { key: string; label: string; type: "string"; placeholder?: string }
  | { key: string; label: string; type: "number"; min?: number; max?: number; step?: number }
  | { key: string; label: string; type: "stringMap"; placeholder?: string };

export interface VettedPluginDefinition {
  id: string;
  kind: PlaygroundPluginKind;
  packageName: string;
  babelPluginName?: string;
  label: string;
  description: string;
  optionSchema: z.ZodType<Record<string, unknown>>;
  defaultOptions: Record<string, unknown>;
  optionFields: PluginOptionDescriptor[];
}

const UNSAFE_OPTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function safeRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  for (const key of Object.keys(value)) {
    if (UNSAFE_OPTION_KEYS.has(key)) return false;
  }
  return true;
}

const emptyOptionsSchema = z.object({}).strict();
const looseOptionSchema = z.object({ loose: z.boolean().default(false) }).strict();

const pipelineOptionsSchema = z.object({
  proposal: z.enum(["hack", "fsharp", "minimal"]).default("hack"),
  topicToken: z.enum(["%", "^", "#", "@@"]).default("%"),
}).strict();

const decoratorsOptionsSchema = z.object({
  version: z.enum(["2023-11", "2023-05", "legacy"]).default("2023-11"),
}).strict();

const reactJsxOptionsSchema = z.object({
  runtime: z.enum(["automatic", "classic"]).default("automatic"),
  pragma: z.string().max(64).regex(/^[A-Za-z_$][\w$.]*$/, "Pragma must be a valid JS identifier.").optional().or(z.literal("")),
  pragmaFrag: z.string().max(64).regex(/^[A-Za-z_$][\w$.]*$/, "PragmaFrag must be a valid JS identifier.").optional().or(z.literal("")),
}).strict();

const arrowOptionsSchema = z.object({
  spec: z.boolean().default(false),
}).strict();

const postcssNestedOptionsSchema = z.object({
  preserveEmpty: z.boolean().default(false),
}).strict();

const postcssSimpleVarsOptionsSchema = z.object({
  silent: z.boolean().default(false),
  variables: z.record(z.string().max(64), z.string().max(256)).optional(),
}).strict();

const postcssCalcOptionsSchema = z.object({
  precision: z.number().int().min(0).max(15).default(5),
  preserve: z.boolean().default(false),
  warnWhenCannotResolve: z.boolean().default(false),
}).strict();

const postcssCustomMediaOptionsSchema = z.object({
  preserve: z.boolean().default(false),
}).strict();

export const VETTED_PLUGINS: VettedPluginDefinition[] = [
  {
    id: "babel/proposal-pipeline-operator",
    kind: "babel",
    packageName: "@babel/plugin-proposal-pipeline-operator",
    babelPluginName: "proposal-pipeline-operator",
    label: "Pipeline Operator (|>)",
    description: "Transforms TC39 pipeline operator (|>) expressions.",
    optionSchema: pipelineOptionsSchema,
    defaultOptions: { proposal: "hack", topicToken: "%" },
    optionFields: [
      {
        key: "proposal",
        label: "Proposal",
        type: "select",
        choices: [
          { value: "hack", label: "Hack" },
          { value: "fsharp", label: "F#" },
          { value: "minimal", label: "Minimal" },
        ],
      },
      {
        key: "topicToken",
        label: "Topic token (Hack)",
        type: "select",
        choices: [
          { value: "%", label: "%" },
          { value: "^", label: "^" },
          { value: "#", label: "#" },
          { value: "@@", label: "@@" },
        ],
      },
    ],
  },
  {
    id: "babel/proposal-decorators",
    kind: "babel",
    packageName: "@babel/plugin-proposal-decorators",
    babelPluginName: "proposal-decorators",
    label: "Decorators",
    description: "Transforms class and method decorators.",
    optionSchema: decoratorsOptionsSchema,
    defaultOptions: { version: "2023-11" },
    optionFields: [
      {
        key: "version",
        label: "Spec version",
        type: "select",
        choices: [
          { value: "2023-11", label: "2023-11" },
          { value: "2023-05", label: "2023-05" },
          { value: "legacy", label: "Legacy" },
        ],
      },
    ],
  },
  {
    id: "babel/proposal-do-expressions",
    kind: "babel",
    packageName: "@babel/plugin-proposal-do-expressions",
    babelPluginName: "proposal-do-expressions",
    label: "Do Expressions",
    description: "Transforms block-scoped do { ... } expressions.",
    optionSchema: emptyOptionsSchema,
    defaultOptions: {},
    optionFields: [],
  },
  {
    id: "babel/proposal-throw-expressions",
    kind: "babel",
    packageName: "@babel/plugin-proposal-throw-expressions",
    babelPluginName: "proposal-throw-expressions",
    label: "Throw Expressions",
    description: "Allows throw statements in expression positions.",
    optionSchema: emptyOptionsSchema,
    defaultOptions: {},
    optionFields: [],
  },
  {
    id: "babel/transform-react-jsx",
    kind: "babel",
    packageName: "@babel/plugin-transform-react-jsx",
    babelPluginName: "transform-react-jsx",
    label: "React JSX Transform",
    description: "Compiles JSX with configurable runtime and custom pragma.",
    optionSchema: reactJsxOptionsSchema,
    defaultOptions: { runtime: "automatic", pragma: "", pragmaFrag: "" },
    optionFields: [
      {
        key: "runtime",
        label: "Runtime",
        type: "select",
        choices: [
          { value: "automatic", label: "Automatic" },
          { value: "classic", label: "Classic" },
        ],
      },
      { key: "pragma", label: "Pragma (Classic)", type: "string", placeholder: "React.createElement or h" },
      { key: "pragmaFrag", label: "Fragment (Classic)", type: "string", placeholder: "React.Fragment" },
    ],
  },
  {
    id: "babel/transform-arrow-functions",
    kind: "babel",
    packageName: "@babel/plugin-transform-arrow-functions",
    babelPluginName: "transform-arrow-functions",
    label: "Arrow Functions",
    description: "Compiles arrow functions to ES5 function expressions.",
    optionSchema: arrowOptionsSchema,
    defaultOptions: { spec: false },
    optionFields: [{ key: "spec", label: "Spec-compliant this binding", type: "boolean" }],
  },
  {
    id: "babel/transform-optional-chaining",
    kind: "babel",
    packageName: "@babel/plugin-transform-optional-chaining",
    babelPluginName: "transform-optional-chaining",
    label: "Optional Chaining (?.)",
    description: "Compiles optional chaining (?.) operators.",
    optionSchema: looseOptionSchema,
    defaultOptions: { loose: false },
    optionFields: [{ key: "loose", label: "Loose mode", type: "boolean" }],
  },
  {
    id: "babel/transform-nullish-coalescing-operator",
    kind: "babel",
    packageName: "@babel/plugin-transform-nullish-coalescing-operator",
    babelPluginName: "transform-nullish-coalescing-operator",
    label: "Nullish Coalescing (??)",
    description: "Compiles nullish coalescing (??) operators.",
    optionSchema: looseOptionSchema,
    defaultOptions: { loose: false },
    optionFields: [{ key: "loose", label: "Loose mode", type: "boolean" }],
  },
  {
    id: "babel/transform-class-properties",
    kind: "babel",
    packageName: "@babel/plugin-transform-class-properties",
    babelPluginName: "transform-class-properties",
    label: "Class Properties",
    description: "Compiles static and instance class fields.",
    optionSchema: looseOptionSchema,
    defaultOptions: { loose: false },
    optionFields: [{ key: "loose", label: "Loose mode", type: "boolean" }],
  },
  {
    id: "babel/proposal-export-default-from",
    kind: "babel",
    packageName: "@babel/plugin-proposal-export-default-from",
    babelPluginName: "proposal-export-default-from",
    label: "Export Default From",
    description: "Supports export v from 'mod' syntax.",
    optionSchema: emptyOptionsSchema,
    defaultOptions: {},
    optionFields: [],
  },
  {
    id: "postcss/postcss-nested",
    kind: "postcss",
    packageName: "postcss-nested",
    label: "PostCSS Nested",
    description: "Unwraps nested rules and & parent selectors.",
    optionSchema: postcssNestedOptionsSchema,
    defaultOptions: { preserveEmpty: false },
    optionFields: [{ key: "preserveEmpty", label: "Preserve empty rules", type: "boolean" }],
  },
  {
    id: "postcss/postcss-simple-vars",
    kind: "postcss",
    packageName: "postcss-simple-vars",
    label: "PostCSS Simple Vars",
    description: "Expands Sass-style $variable declarations in CSS.",
    optionSchema: postcssSimpleVarsOptionsSchema,
    defaultOptions: { silent: false },
    optionFields: [
      { key: "silent", label: "Ignore unknown variables", type: "boolean" },
      { key: "variables", label: "Default variables (JSON)", type: "stringMap", placeholder: '{"accent": "#38bdf8"}' },
    ],
  },
  {
    id: "postcss/postcss-calc",
    kind: "postcss",
    packageName: "postcss-calc",
    label: "PostCSS Calc",
    description: "Reduces static calc() expressions at build time.",
    optionSchema: postcssCalcOptionsSchema,
    defaultOptions: { precision: 5, preserve: false, warnWhenCannotResolve: false },
    optionFields: [
      { key: "precision", label: "Precision", type: "number", min: 0, max: 15, step: 1 },
      { key: "preserve", label: "Preserve original calc()", type: "boolean" },
      { key: "warnWhenCannotResolve", label: "Warn on unresolved calc()", type: "boolean" },
    ],
  },
  {
    id: "postcss/postcss-custom-media",
    kind: "postcss",
    packageName: "postcss-custom-media",
    label: "PostCSS Custom Media",
    description: "Expands @custom-media query aliases.",
    optionSchema: postcssCustomMediaOptionsSchema,
    defaultOptions: { preserve: false },
    optionFields: [{ key: "preserve", label: "Preserve @custom-media rules", type: "boolean" }],
  },
];

const VETTED_PLUGIN_MAP = new Map(VETTED_PLUGINS.map(plugin => [plugin.id, plugin]));

export function getVettedPlugin(pluginId: string): VettedPluginDefinition | undefined {
  return VETTED_PLUGIN_MAP.get(pluginId);
}

export interface PlaygroundPluginPreset {
  id: string;
  label: string;
  description: string;
  babel: Omit<PlaygroundPluginEntry, "id">[];
  postcss: Omit<PlaygroundPluginEntry, "id">[];
}

export const PLAYGROUND_PLUGIN_PRESETS: PlaygroundPluginPreset[] = [
  {
    id: "pipeline-and-do",
    label: "Pipeline + Do Expressions",
    description: "Enables Babel |> pipeline operator (Hack %) and do { ... } expressions.",
    babel: [
      { pluginId: "babel/proposal-pipeline-operator", enabled: true, options: { proposal: "hack", topicToken: "%" } },
      { pluginId: "babel/proposal-do-expressions", enabled: true, options: {} },
    ],
    postcss: [],
  },
  {
    id: "custom-jsx-h",
    label: "Classic JSX (h pragma)",
    description: "Transforms JSX to h(type, props, ...children) calls.",
    babel: [
      { pluginId: "babel/transform-react-jsx", enabled: true, options: { runtime: "classic", pragma: "h", pragmaFrag: "Fragment" } },
    ],
    postcss: [],
  },
  {
    id: "decorators-modern",
    label: "Decorators (2023-11)",
    description: "Enables TC39 2023-11 class and method decorators.",
    babel: [
      { pluginId: "babel/proposal-decorators", enabled: true, options: { version: "2023-11" } },
    ],
    postcss: [],
  },
  {
    id: "postcss-tokens-nesting",
    label: "PostCSS Tokens & Nesting",
    description: "Runs Simple Vars -> Nested -> Calc -> Custom Media in order.",
    babel: [],
    postcss: [
      { pluginId: "postcss/postcss-simple-vars", enabled: true, options: { silent: false } },
      { pluginId: "postcss/postcss-nested", enabled: true, options: { preserveEmpty: false } },
      { pluginId: "postcss/postcss-calc", enabled: true, options: { precision: 5, preserve: false, warnWhenCannotResolve: false } },
      { pluginId: "postcss/postcss-custom-media", enabled: true, options: { preserve: false } },
    ],
  },
];

export function createPluginEntry(pluginId: string, overrides?: Partial<PlaygroundPluginEntry>): PlaygroundPluginEntry {
  const def = getVettedPlugin(pluginId);
  if (!def) throw new Error(`Plugin "${pluginId}" is not in the approved browser plugin registry.`);
  return {
    id: overrides?.id ?? crypto.randomUUID(),
    pluginId: def.id,
    enabled: overrides?.enabled ?? true,
    options: def.optionSchema.parse({ ...def.defaultOptions, ...(overrides?.options ?? {}) }),
  };
}

export function validatePluginEntry(raw: unknown, expectedKind?: PlaygroundPluginKind): PlaygroundPluginEntry {
  if (!safeRecord(raw)) throw new Error("Invalid plugin entry.");
  if (typeof raw.pluginId !== "string") throw new Error("Plugin entry is missing pluginId.");
  const def = getVettedPlugin(raw.pluginId);
  if (!def) throw new Error(`Unsupported or unapproved plugin: ${raw.pluginId}`);
  if (expectedKind && def.kind !== expectedKind) {
    throw new Error(`Plugin ${raw.pluginId} is a ${def.kind} plugin and cannot run in ${expectedKind}.`);
  }
  const id = typeof raw.id === "string" && raw.id.length > 0 && raw.id.length <= 128 ? raw.id : crypto.randomUUID();
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : true;
  const rawOptions = raw.options === undefined ? {} : raw.options;
  if (!safeRecord(rawOptions)) throw new Error(`Invalid options for plugin ${def.label}.`);
  const parsed = def.optionSchema.safeParse({ ...def.defaultOptions, ...rawOptions });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    throw new Error(`Invalid options for ${def.label} (${def.id}): ${path}${issue?.message ?? "validation failed"}`);
  }
  return { id, pluginId: def.id, enabled, options: parsed.data };
}

export function parsePlaygroundPluginConfig(raw: unknown): PlaygroundPluginConfig {
  if (!safeRecord(raw)) throw new Error("Invalid playground plugins configuration.");
  const parseList = (list: unknown, kind: PlaygroundPluginKind): PlaygroundPluginEntry[] => {
    if (list === undefined) return [];
    if (!Array.isArray(list) || list.length > MAX_PLUGINS_PER_PIPELINE) {
      throw new Error(`Invalid ${kind} plugin list (max ${MAX_PLUGINS_PER_PIPELINE} plugins).`);
    }
    return list.map(item => validatePluginEntry(item, kind));
  };
  return {
    babel: parseList(raw.babel, "babel"),
    postcss: parseList(raw.postcss, "postcss"),
  };
}

export function normalizePlaygroundPluginConfig(raw?: PlaygroundPluginConfig): PlaygroundPluginConfig {
  if (!raw) return { babel: [], postcss: [] };
  return {
    babel: (raw.babel ?? []).map(entry => ({ ...entry, options: { ...entry.options } })),
    postcss: (raw.postcss ?? []).map(entry => ({ ...entry, options: { ...entry.options } })),
  };
}
