import type { Linter } from "eslint-linter-browserify";
import type { Options as PrettierOptions, Plugin as FormatterPlugin } from "prettier";
import type { LintDiagnostic } from "../../compiler/browserLinter";
import ruffWasmUrl from "@astral-sh/ruff-wasm-web/ruff_wasm_bg.wasm?url";
import stylelintBundleUrl from "stylelint-bundle/dist/stylelint-bundle.min.js?url";

type FormattingFile = { name: string; content: string };
type FormatRequest = {
  projectFiles?: FormattingFile[];
  range?: { from: number; to: number };
};
type FormatterName = "prettier" | "ruff" | "sql";

type StylelintWarning = { line?: number; column?: number; endLine?: number; endColumn?: number; severity?: "error" | "warning"; rule?: string; text?: string };
type BrowserStylelint = {
  lint(options: { code: string; codeFilename?: string; config: { rules: Record<string, unknown> }; customSyntax?: unknown; fix?: boolean }): Promise<{
    code?: string;
    results: Array<{ warnings?: StylelintWarning[] }>;
  }>;
};

const prettierFormatters: Record<string, { parser: string; plugins: () => Promise<FormatterPlugin[]> }> = {
  html: { parser: "html", plugins: async () => [await import("prettier/plugins/html")] },
  htm: { parser: "html", plugins: async () => [await import("prettier/plugins/html")] },
  css: { parser: "css", plugins: async () => [await import("prettier/plugins/postcss")] },
  less: { parser: "less", plugins: async () => [await import("prettier/plugins/postcss")] },
  scss: { parser: "scss", plugins: async () => [await import("prettier/plugins/postcss")] },
  sass: { parser: "scss", plugins: async () => [await import("prettier/plugins/postcss")] },
  json: { parser: "json", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  jsonc: { parser: "jsonc", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  md: { parser: "markdown", plugins: async () => [await import("prettier/plugins/markdown")] },
  markdown: { parser: "markdown", plugins: async () => [await import("prettier/plugins/markdown")] },
  yaml: { parser: "yaml", plugins: async () => [await import("prettier/plugins/yaml")] },
  yml: { parser: "yaml", plugins: async () => [await import("prettier/plugins/yaml")] },
  js: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  jsx: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  mjs: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  cjs: { parser: "babel", plugins: async () => [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")] },
  ts: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
  tsx: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
  mts: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
  cts: { parser: "typescript", plugins: async () => [await import("prettier/plugins/typescript"), await import("prettier/plugins/estree")] },
};

const prettierOptionKeys = new Set<keyof PrettierOptions>([
  "arrowParens", "bracketSameLine", "bracketSpacing", "embeddedLanguageFormatting", "endOfLine",
  "htmlWhitespaceSensitivity", "insertPragma", "jsxSingleQuote", "objectWrap", "printWidth", "proseWrap",
  "quoteProps", "rangeEnd", "rangeStart", "requirePragma", "semi", "singleAttributePerLine", "singleQuote",
  "tabWidth", "trailingComma", "useTabs", "vueIndentScriptAndStyle", "experimentalTernaries",
]);

function extension(fileName: string) { return fileName.split(".").at(-1)?.toLowerCase() ?? ""; }

export function formatterForFile(fileName: string): FormatterName | null {
  const ext = extension(fileName);
  if (prettierFormatters[ext]) return "prettier";
  if (ext === "py" || ext === "pyi") return "ruff";
  if (ext === "sql") return "sql";
  return null;
}

export function supportsSelectionFormatting(fileName: string) {
  return formatterForFile(fileName) === "prettier";
}

function parseJsonObject(source: string, fileName: string): Record<string, unknown> {
  const value = JSON.parse(source) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${fileName} must contain a JSON object.`);
  return value as Record<string, unknown>;
}

function projectPrettierOptions(files: FormattingFile[] = []): Partial<PrettierOptions> {
  const configFile = files.find(file => [".prettierrc", ".prettierrc.json", "prettier.config.json"].includes(file.name));
  const packageFile = files.find(file => file.name === "package.json");
  let config: Record<string, unknown> = {};
  if (configFile) config = parseJsonObject(configFile.content, configFile.name);
  if (packageFile) {
    const manifest = parseJsonObject(packageFile.content, packageFile.name);
    if (manifest.prettier && typeof manifest.prettier === "object" && !Array.isArray(manifest.prettier)) {
      config = { ...config, ...(manifest.prettier as Record<string, unknown>) };
    }
  }
  return Object.fromEntries(Object.entries(config).filter(([key]) => prettierOptionKeys.has(key as keyof PrettierOptions))) as Partial<PrettierOptions>;
}

export function mapCursorOffset(before: string, after: string, offset: number) {
  const cursor = Math.max(0, Math.min(before.length, offset));
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++;
  if (cursor <= prefix) return cursor;
  let suffix = 0;
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - suffix - 1] === after[after.length - suffix - 1]) suffix++;
  if (cursor >= before.length - suffix) return Math.max(0, after.length - (before.length - cursor));
  return Math.min(after.length - suffix, prefix + Math.round((cursor - prefix) * (after.length - suffix - prefix) / Math.max(1, before.length - suffix - prefix)));
}

type RuffModule = typeof import("@astral-sh/ruff-wasm-web");
let ruffModulePromise: Promise<RuffModule> | null = null;
let ruffInitPromise: Promise<void> | null = null;

async function getRuffModule() {
  ruffModulePromise ??= import("@astral-sh/ruff-wasm-web");
  const module = await ruffModulePromise;
  ruffInitPromise ??= module.default(ruffWasmUrl)
    .then(() => undefined)
    .catch(error => { ruffInitPromise = null; throw error; });
  await ruffInitPromise;
  return module;
}

function createRuffWorkspace(module: RuffModule, files: FormattingFile[] = []) {
  const config = files.find(file => file.name === "ruff.toml" || file.name === ".ruff.toml");
  return config
    ? module.Workspace.fromToml(config.content, module.PositionEncoding.Utf16)
    : new module.Workspace({
      "line-length": 88,
      "indent-width": 4,
      format: { "indent-style": "space", "quote-style": "double" },
      lint: { select: ["E4", "E7", "E9", "F"] },
    }, module.PositionEncoding.Utf16);
}

function sqlFormatterOptions(files: FormattingFile[] = []) {
  const configFile = files.find(file => file.name === ".sql-formatter.json");
  if (!configFile) return { language: "sql" as const, keywordCase: "upper" as const, tabWidth: 2 } as unknown as import("sql-formatter").FormatOptions;
  const config = parseJsonObject(configFile.content, configFile.name);
  const allowed = new Set(["language", "tabWidth", "useTabs", "keywordCase", "dataTypeCase", "functionCase", "identifierCase", "logicalOperatorNewline", "linesBetweenQueries", "expressionWidth", "denseOperators", "newlineBeforeSemicolon"]);
  const safe = Object.fromEntries(Object.entries(config).filter(([key]) => allowed.has(key)));
  return { language: "sql" as const, keywordCase: "upper" as const, tabWidth: 2, ...safe } as unknown as import("sql-formatter").FormatOptions;
}

export async function formatCode(source: string, fileName: string, cursorOffset: number, request: FormatRequest = {}) {
  const formatter = formatterForFile(fileName);
  if (!formatter) throw new Error(`Formatting is not supported for .${extension(fileName) || "(no extension)"} files.`);
  if (request.range && !supportsSelectionFormatting(fileName)) throw new Error(`Selection formatting is not supported for .${extension(fileName)} files.`);

  if (formatter === "prettier") {
    const entry = prettierFormatters[extension(fileName)]!;
    const [{ formatWithCursor }, plugins, projectOptions] = await Promise.all([
      import("prettier/standalone"), entry.plugins(), Promise.resolve(projectPrettierOptions(request.projectFiles)),
    ]);
    const range = request.range ? { rangeStart: request.range.from, rangeEnd: request.range.to } : {};
    return formatWithCursor(source, {
      singleQuote: true,
      tabWidth: 2,
      ...projectOptions,
      cursorOffset,
      filepath: fileName,
      parser: entry.parser,
      plugins,
      ...range,
    });
  }

  if (formatter === "ruff") {
    const module = await getRuffModule();
    const workspace = createRuffWorkspace(module, request.projectFiles);
    try {
      const formatted = workspace.format(source);
      return { formatted, cursorOffset: mapCursorOffset(source, formatted, cursorOffset) };
    } finally { workspace.free(); }
  }

  const { format } = await import("sql-formatter");
  const formatted = format(source, sqlFormatterOptions(request.projectFiles));
  return { formatted, cursorOffset: mapCursorOffset(source, formatted, cursorOffset) };
}

const eslintConfig: Parameters<Linter["verify"]>[1] = {
  languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } },
  rules: {
    "no-debugger": "error",
    "no-unreachable": "error",
    "no-constant-condition": "warn",
    "no-duplicate-case": "error",
    "eqeqeq": "warn",
    "no-fallthrough": "error",
    "no-unsafe-finally": "error",
    "no-constant-binary-expression": "error",
    "no-unexpected-multiline": "error",
  },
};

export async function lintJavaScriptProject(files: FormattingFile[]): Promise<LintDiagnostic[]> {
  const { Linter } = await import("eslint-linter-browserify");
  const linter = new Linter();
  return files.filter(file => /\.(?:js|jsx|mjs|cjs)$/i.test(file.name) && !file.content.startsWith("data:")).flatMap(file =>
    linter.verify(file.content, eslintConfig, { filename: file.name }).map((message: { line?: number; column?: number; severity: number; ruleId: string | null; message: string }) => ({
      file: file.name,
      line: message.line ?? 1,
      column: message.column ?? 1,
      severity: message.severity === 2 ? "error" as const : "warning" as const,
      rule: `eslint/${message.ruleId ?? "parse"}`,
      message: message.message,
    })));
}

function offsetAt(source: string, row: number, column: number) {
  let offset = 0;
  for (let line = 1; line < row; line++) {
    const next = source.indexOf("\n", offset);
    if (next < 0) return source.length;
    offset = next + 1;
  }
  return Math.min(source.length, offset + Math.max(0, column - 1));
}

function applyTextEdits(source: string, edits: Array<{ start: number; end: number; text: string }>) {
  const ordered = edits.slice().sort((left, right) => right.start - left.start || right.end - left.end);
  for (let index = 1; index < ordered.length; index++) if (ordered[index - 1]!.start < ordered[index]!.end) return null;
  return ordered.reduce((content, edit) => content.slice(0, edit.start) + edit.text + content.slice(edit.end), source);
}

export async function fixJavaScriptProjectFiles(files: FormattingFile[]) {
  const { Linter } = await import("eslint-linter-browserify");
  const linter = new Linter();
  return files.filter(file => /\.(?:js|jsx|mjs|cjs)$/i.test(file.name) && !file.content.startsWith("data:")).flatMap(file => {
    const result = linter.verifyAndFix(file.content, eslintConfig, { filename: file.name });
    return result.fixed && result.output !== file.content ? [{ name: file.name, content: result.output }] : [];
  });
}

export async function lintPythonProject(files: FormattingFile[]): Promise<LintDiagnostic[]> {
  const pythonFiles = files.filter(file => /\.pyi?$/i.test(file.name) && !file.content.startsWith("data:"));
  if (!pythonFiles.length) return [];
  const module = await getRuffModule();
  const workspace = createRuffWorkspace(module, files);
  try {
    return pythonFiles.flatMap(file => (workspace.check(file.content) as import("@astral-sh/ruff-wasm-web").Diagnostic[]).map(diagnostic => ({
      file: file.name,
      line: diagnostic.start_location.row,
      column: diagnostic.start_location.column,
      severity: diagnostic.code?.startsWith("F") ? "error" as const : "warning" as const,
      rule: diagnostic.code ? `ruff/${diagnostic.code}` : "ruff",
      message: diagnostic.message,
    })));
  } finally { workspace.free(); }
}

export async function fixPythonProjectFiles(files: FormattingFile[]) {
  const pythonFiles = files.filter(file => /\.pyi?$/i.test(file.name) && !file.content.startsWith("data:"));
  if (!pythonFiles.length) return [];
  const module = await getRuffModule();
  const workspace = createRuffWorkspace(module, files);
  try {
    return pythonFiles.flatMap(file => {
      const diagnostics = workspace.check(file.content) as import("@astral-sh/ruff-wasm-web").Diagnostic[];
      const edits = diagnostics.flatMap(diagnostic => diagnostic.fix?.edits.map(edit => ({
        start: offsetAt(file.content, edit.location.row, edit.location.column),
        end: offsetAt(file.content, edit.end_location.row, edit.end_location.column),
        text: edit.content ?? "",
      })) ?? []);
      const content = applyTextEdits(file.content, edits);
      return content !== null && content !== file.content ? [{ name: file.name, content }] : [];
    });
  } finally { workspace.free(); }
}

let stylelintPromise: Promise<BrowserStylelint> | null = null;

async function getBrowserStylelint() {
  const scope = globalThis as typeof globalThis & { stylelint?: BrowserStylelint };
  if (scope.stylelint) return scope.stylelint;
  stylelintPromise ??= (async () => {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = stylelintBundleUrl;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Stylelint browser bundle could not be loaded."));
      document.head.appendChild(script);
    });
    if (!scope.stylelint) throw new Error("Stylelint browser bundle did not expose its API.");
    return scope.stylelint;
  })().catch(error => { stylelintPromise = null; throw error; });
  return stylelintPromise;
}

function projectStylelintRules(files: FormattingFile[] = []) {
  const defaults: Record<string, unknown> = {
    "block-no-empty": true,
    "color-hex-length": ["short"],
    "color-no-invalid-hex": true,
    "declaration-block-no-duplicate-properties": true,
    "declaration-block-no-shorthand-property-overrides": true,
    "font-family-no-duplicate-names": true,
    "function-no-unknown": true,
    "media-feature-name-no-unknown": true,
    "no-duplicate-at-import-rules": true,
    "no-duplicate-selectors": true,
    "no-empty-source": true,
    "property-no-unknown": true,
    "selector-pseudo-class-no-unknown": true,
    "selector-pseudo-element-no-unknown": true,
    "unit-no-unknown": true,
  };
  const configFile = files.find(file => [".stylelintrc", ".stylelintrc.json", "stylelint.config.json"].includes(file.name));
  const packageFile = files.find(file => file.name === "package.json");
  let configured: Record<string, unknown> | undefined;
  if (configFile) configured = parseJsonObject(configFile.content, configFile.name);
  if (packageFile) {
    const manifest = parseJsonObject(packageFile.content, packageFile.name);
    if (manifest.stylelint && typeof manifest.stylelint === "object" && !Array.isArray(manifest.stylelint)) {
      configured = { ...configured, ...(manifest.stylelint as Record<string, unknown>) };
    }
  }
  return { ...defaults, ...(configured?.rules && typeof configured.rules === "object" ? configured.rules as Record<string, unknown> : {}) };
}

async function lintStyleFile(file: FormattingFile, projectFiles: FormattingFile[], fix = false) {
  const stylelint = await getBrowserStylelint();
  const customSyntax = /\.scss$/i.test(file.name) ? (await import("postcss-scss")).default : undefined;
  return stylelint.lint({
    code: file.content,
    codeFilename: file.name,
    config: { rules: projectStylelintRules(projectFiles) },
    customSyntax,
    ...(fix ? { fix: true } : {}),
  });
}

export async function lintStyleProject(files: FormattingFile[]): Promise<LintDiagnostic[]> {
  const styleFiles = files.filter(file => /\.(?:css|scss)$/i.test(file.name) && !file.content.startsWith("data:"));
  if (!styleFiles.length) return [];
  return (await Promise.all(styleFiles.map(async file => {
    try {
      const result = await lintStyleFile(file, files);
      return (result.results ?? []).flatMap(entry => (entry.warnings ?? []).map(warning => ({
        file: file.name,
        line: warning.line ?? 1,
        column: warning.column ?? 1,
        severity: warning.severity === "warning" ? "warning" as const : "error" as const,
        rule: `stylelint/${warning.rule ?? "parse"}`,
        message: warning.text ?? "Stylelint reported a problem.",
      })));
    } catch (error) {
      return [{ file: file.name, line: 1, column: 1, severity: "error" as const, rule: "stylelint/parse", message: error instanceof Error ? error.message : "Stylelint could not analyze this file." }];
    }
  }))).flat();
}

export async function fixStyleProjectFiles(files: FormattingFile[]) {
  const styleFiles = files.filter(file => /\.(?:css|scss)$/i.test(file.name) && !file.content.startsWith("data:"));
  return (await Promise.all(styleFiles.map(async file => {
    try {
      const result = await lintStyleFile(file, files, true);
      let content = result.code ?? file.content;
      if (content === file.content) {
        const edits = (result.results ?? []).flatMap(entry => (entry.warnings ?? []).flatMap(warning => {
          if (warning.rule !== "color-hex-length" || !warning.line || !warning.column || !warning.endLine || !warning.endColumn) return [];
          const match = warning.text?.match(/Expected "(#[\da-f]+)" to be "(#[\da-f]+)"/i);
          if (!match) return [];
          const start = offsetAt(file.content, warning.line, warning.column);
          const end = offsetAt(file.content, warning.endLine!, warning.endColumn!);
          return file.content.slice(start, end).toLowerCase() === match[1]!.toLowerCase()
            ? [{ start, end, text: match[2]! }]
            : [];
        }));
        content = applyTextEdits(file.content, edits) ?? file.content;
      }
      return content !== file.content ? [{ name: file.name, content }] : [];
    } catch { return []; }
  }))).flat();
}

export async function lintSqlProject(files: FormattingFile[]): Promise<LintDiagnostic[]> {
  const sqlFiles = files.filter(file => /\.sql$/i.test(file.name) && !file.content.startsWith("data:"));
  if (!sqlFiles.length) return [];
  const { format } = await import("sql-formatter");
  const options = sqlFormatterOptions(files);
  return sqlFiles.flatMap(file => {
    try {
      format(file.content, options);
      return [];
    } catch (error) {
      const message = error instanceof Error ? error.message : "SQL syntax could not be parsed.";
      const location = message.match(/at line (\d+) column (\d+)/i);
      return [{
        file: file.name,
        line: location ? Number(location[1]) : 1,
        column: location ? Number(location[2]) : 1,
        severity: "error" as const,
        rule: "sql-formatter/parse",
        message: `SQL parse error: ${message.split("\n")[0]}`,
      }];
    }
  });
}
