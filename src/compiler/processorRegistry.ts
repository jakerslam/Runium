import { z } from "zod";

export type ProcessorCategory =
  | "formatter"
  | "linter"
  | "parser"
  | "transformer"
  | "preprocessor"
  | "framework-compiler"
  | "bundler"
  | "optimizer"
  | "asset-processor"
  | "static-site-generator";

export type ProcessorExecutionEnv = "main-thread" | "web-worker" | "wasm-worker" | "sandbox-iframe";

export interface ProcessorResourceLimits {
  timeoutMs: number;
  maxInputBytes: number;
  maxOutputBytes: number;
}

export interface ProcessorDefinition {
  id: string;
  name: string;
  version: string;
  description: string;
  category: ProcessorCategory;
  inputTypes: string[];
  outputTypes: string[];
  extensions: string[];
  configFiles: string[];
  requiredDependencies: string[];
  optionalDependencies: string[];
  configSchema: z.ZodType<Record<string, unknown>>;
  defaultConfig: Record<string, unknown>;
  executionEnv: ProcessorExecutionEnv;
  securityRestrictions: string[];
  resourceLimits: ProcessorResourceLimits;
  sourceMapSupport: boolean;
  cacheable: boolean;
  compatibilityConstraints: string[];
}

const DEFAULT_LIMITS: ProcessorResourceLimits = {
  timeoutMs: 5000,
  maxInputBytes: 1024 * 1024,
  maxOutputBytes: 2 * 1024 * 1024,
};

const emptySchema = z.object({}).passthrough();

export const PROCESSOR_REGISTRY: ProcessorDefinition[] = [
  {
    id: "proc/tailwindcss",
    name: "Tailwind CSS v4 (browser build)",
    version: "4.3.5 / tailwindcss-iso 1.0.7",
    description: "Scans project source and generates Tailwind utility CSS with browser Oxide WASM, including CSS source maps.",
    category: "preprocessor",
    inputTypes: ["text/html", "text/css", "application/javascript", "text/typescript"],
    outputTypes: ["text/css"],
    extensions: [".html", ".htm", ".css", ".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte"],
    configFiles: ["tailwind.config.json"],
    requiredDependencies: ["tailwindcss", "tailwindcss-iso"],
    optionalDependencies: [],
    configSchema: z.object({ mode: z.literal("build") }).passthrough(),
    defaultConfig: { mode: "build" },
    executionEnv: "main-thread",
    securityRestrictions: ["Single-threaded browser WASM and CSS compiler", "No custom plugins or executable config", "Validated JSON theme subset", "Project source only"],
    resourceLimits: { timeoutMs: 15000, maxInputBytes: 2 * 1024 * 1024, maxOutputBytes: 4 * 1024 * 1024 },
    sourceMapSupport: true,
    cacheable: true,
    compatibilityConstraints: ["Tailwind v4 CSS configuration", "Build mode supports declarative color and screen theme tokens", "Authored CSS maps to its original file; scanned HTML/TSX candidates do not include source offsets"],
  },
  {
    id: "proc/markdown",
    name: "Markdown (marked)",
    version: "18.4.1",
    description: "Compiles Markdown documents to HTML fragments.",
    category: "preprocessor",
    inputTypes: ["text/markdown"],
    outputTypes: ["text/html"],
    extensions: [".md", ".markdown"],
    configFiles: [],
    requiredDependencies: ["marked"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["No filesystem access"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/pug",
    name: "Pug",
    version: "6.0.0",
    description: "Compiles Pug templates in an isolated worker and sandboxed iframe.",
    category: "preprocessor",
    inputTypes: ["text/x-pug"],
    outputTypes: ["text/html"],
    extensions: [".pug"],
    configFiles: [],
    requiredDependencies: ["pug-lexer", "pug-parser", "pug-code-gen"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "sandbox-iframe",
    securityRestrictions: ["No includes/extends", "Opaque-origin CSP sandbox"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["No filesystem includes"],
  },
  {
    id: "proc/scss",
    name: "SCSS (Dart Sass)",
    version: "1.93.3",
    description: "Compiles SCSS syntax to CSS with project-local partial resolution.",
    category: "preprocessor",
    inputTypes: ["text/x-scss"],
    outputTypes: ["text/css"],
    extensions: [".scss"],
    configFiles: [],
    requiredDependencies: ["sass"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["Virtual project filesystem only", "No external URL imports"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: true,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/sass",
    name: "Sass (Indented)",
    version: "1.93.3",
    description: "Compiles indented Sass syntax to CSS.",
    category: "preprocessor",
    inputTypes: ["text/x-sass"],
    outputTypes: ["text/css"],
    extensions: [".sass"],
    configFiles: [],
    requiredDependencies: ["sass"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["Virtual project filesystem only"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: true,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/less",
    name: "Less",
    version: "4.4.2",
    description: "Compiles Less stylesheets to CSS with JS evaluation disabled.",
    category: "preprocessor",
    inputTypes: ["text/x-less"],
    outputTypes: ["text/css"],
    extensions: [".less"],
    configFiles: [],
    requiredDependencies: ["less"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["javascriptEnabled: false", "No @plugin"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/stylus",
    name: "Stylus",
    version: "0.64.0",
    description: "Compiles Stylus stylesheets in a dedicated Web Worker.",
    category: "preprocessor",
    inputTypes: ["text/x-stylus"],
    outputTypes: ["text/css"],
    extensions: [".styl"],
    configFiles: [],
    requiredDependencies: ["stylus-lang-bundle"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "web-worker",
    securityRestrictions: ["Isolated Web Worker", "5s timeout"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/postcss",
    name: "PostCSS",
    version: "8.5.8",
    description: "Transforms CSS with vetted browser-compatible PostCSS plugins.",
    category: "transformer",
    inputTypes: ["text/css"],
    outputTypes: ["text/css"],
    extensions: [".css"],
    configFiles: ["postcss.config.json"],
    requiredDependencies: ["postcss"],
    optionalDependencies: ["postcss-nested", "postcss-simple-vars", "postcss-calc", "postcss-custom-media"],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "web-worker",
    securityRestrictions: ["Vetted plugin allowlist", "Network APIs disabled", "5s timeout"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["No Node-only plugins"],
  },
  {
    id: "proc/lightningcss",
    name: "LightningCSS",
    version: "1.33.0",
    description: "Applies vendor prefixing and CSS target lowering via WASM.",
    category: "optimizer",
    inputTypes: ["text/css"],
    outputTypes: ["text/css"],
    extensions: [".css"],
    configFiles: [".browserslistrc"],
    requiredDependencies: ["lightningcss-wasm"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "wasm-worker",
    securityRestrictions: ["WASM sandbox"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/coffeescript",
    name: "CoffeeScript",
    version: "2.7.1",
    description: "Compiles CoffeeScript to bare JavaScript.",
    category: "preprocessor",
    inputTypes: ["text/coffeescript"],
    outputTypes: ["application/javascript"],
    extensions: [".coffee"],
    configFiles: [],
    requiredDependencies: ["coffeescript"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["No Node fs/require"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/babel",
    name: "Babel",
    version: "8.1.9",
    description: "Transforms JS/TS/JSX/TSX with vetted @babel/standalone plugins.",
    category: "transformer",
    inputTypes: ["application/javascript", "text/typescript", "text/jsx", "text/tsx"],
    outputTypes: ["application/javascript"],
    extensions: [".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx"],
    configFiles: ["babel.config.json", ".babelrc"],
    requiredDependencies: ["@babel/standalone"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "web-worker",
    securityRestrictions: ["Vetted plugin allowlist", "Network APIs disabled", "5s timeout"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["No Node-only Babel plugins"],
  },
  {
    id: "proc/esbuild",
    name: "esbuild-wasm",
    version: "0.28.2",
    description: "Bundles JS/TS/JSX/TSX modules, CSS, and local assets.",
    category: "bundler",
    inputTypes: ["application/javascript", "text/typescript", "text/jsx", "text/tsx", "text/css"],
    outputTypes: ["application/javascript", "text/css"],
    extensions: [".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".json", ".csv"],
    configFiles: ["tsconfig.json", "package.json"],
    requiredDependencies: ["esbuild-wasm"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "wasm-worker",
    securityRestrictions: ["Virtual project FS", "External packages via esm.sh import map"],
    resourceLimits: { timeoutMs: 15000, maxInputBytes: 2 * 1024 * 1024, maxOutputBytes: 4 * 1024 * 1024 },
    sourceMapSupport: true,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/nunjucks",
    name: "Nunjucks",
    version: "3.2.4",
    description: "Renders project-local Nunjucks templates to HTML.",
    category: "preprocessor",
    inputTypes: ["text/x-nunjucks"],
    outputTypes: ["text/html"],
    extensions: [".njk", ".nunjucks"],
    configFiles: [],
    requiredDependencies: ["nunjucks"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["Virtual project includes only", "No implicit application-state context"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Project-local templates"],
  },
  {
    id: "proc/mjml",
    name: "MJML",
    version: "5.4.1",
    description: "Compiles MJML email templates to responsive HTML.",
    category: "preprocessor",
    inputTypes: ["text/x-mjml"],
    outputTypes: ["text/html"],
    extensions: [".mjml"],
    configFiles: [],
    requiredDependencies: ["mjml-browser"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["No external filesystem access"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Browser-native"],
  },
  {
    id: "proc/vue",
    name: "Vue SFC Compiler",
    version: "3.5.22",
    description: "Compiles .vue single-file components.",
    category: "framework-compiler",
    inputTypes: ["text/x-vue"],
    outputTypes: ["application/javascript", "text/css"],
    extensions: [".vue"],
    configFiles: [],
    requiredDependencies: ["@vue/compiler-sfc"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["Virtual project FS"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Vue 3"],
  },
  {
    id: "proc/svelte",
    name: "Svelte Compiler",
    version: "5.39.6",
    description: "Compiles .svelte components.",
    category: "framework-compiler",
    inputTypes: ["text/x-svelte"],
    outputTypes: ["application/javascript", "text/css"],
    extensions: [".svelte"],
    configFiles: [],
    requiredDependencies: ["svelte"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["Virtual project FS"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: true,
    compatibilityConstraints: ["Svelte 5"],
  },
  {
    id: "proc/prettier",
    name: "Prettier",
    version: "3.10.2",
    description: "Formats HTML, CSS, JS, TS, JSON, and Markdown files.",
    category: "formatter",
    inputTypes: ["text/html", "text/css", "application/javascript", "text/typescript", "application/json", "text/markdown"],
    outputTypes: ["text/plain"],
    extensions: [".html", ".css", ".scss", ".less", ".js", ".jsx", ".ts", ".tsx", ".json", ".md"],
    configFiles: [".prettierrc", ".prettierrc.json"],
    requiredDependencies: ["prettier"],
    optionalDependencies: [],
    configSchema: emptySchema,
    defaultConfig: {},
    executionEnv: "main-thread",
    securityRestrictions: ["No custom plugins"],
    resourceLimits: DEFAULT_LIMITS,
    sourceMapSupport: false,
    cacheable: false,
    compatibilityConstraints: ["Browser-native"],
  },
];

const PROCESSOR_MAP = new Map(PROCESSOR_REGISTRY.map(proc => [proc.id, proc]));

export function getProcessor(id: string): ProcessorDefinition | undefined {
  return PROCESSOR_MAP.get(id);
}

export function listProcessors(category?: ProcessorCategory): ProcessorDefinition[] {
  return category ? PROCESSOR_REGISTRY.filter(proc => proc.category === category) : [...PROCESSOR_REGISTRY];
}

export function findProcessorsByExtension(filename: string): ProcessorDefinition[] {
  const lower = filename.toLowerCase();
  return PROCESSOR_REGISTRY.filter(proc => proc.extensions.some(ext => lower.endsWith(ext)));
}

export function findProcessorsByConfigFile(filename: string): ProcessorDefinition[] {
  const base = filename.split("/").at(-1)?.toLowerCase() ?? "";
  return PROCESSOR_REGISTRY.filter(proc => proc.configFiles.some(cfg => cfg.toLowerCase() === base));
}
