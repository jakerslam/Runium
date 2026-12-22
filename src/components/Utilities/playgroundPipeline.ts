import { DEFAULT_CSS_PROCESSING, processPlaygroundCss, type CssProcessing } from "./playgroundCssProcessing";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { runPlaygroundBabelPlugins } from "./playgroundBabel";
import { runPlaygroundPostcssPlugins } from "./playgroundPostcss";
import { DEFAULT_PLAYGROUND_PLUGINS, normalizePlaygroundPluginConfig, type PlaygroundPluginConfig } from "./playgroundPlugins";
import { getProcessor } from "../../compiler/processorRegistry";
import { inspectableArtifact, type ProcessorTrace } from "../../compiler/processorTrace";
import { asInlineModule, findInlineMarkupBlocks, withoutInlineLanguage, type InlineMarkupBlock } from "./playgroundInline";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import { inlineTailwindSourceMap, serializeTailwindSourceMap } from "./playgroundTailwindSourceMap";

export interface PlaygroundResource {
  id: string;
  url: string;
  kind: "css" | "script" | "module" | "asset";
  enabled: boolean;
}

export interface PlaygroundConfig {
  html: "html" | "markdown" | "pug";
  css: "css" | "scss" | "sass" | "less" | "stylus";
  javascript: "javascript" | "typescript" | "jsx" | "tsx" | "coffee";
  title: string;
  language: string;
  htmlClass: string;
  bodyClass: string;
  head: string;
  viewport: boolean;
  /** JSON object made available as the top-level Nunjucks template context. */
  context?: Record<string, unknown>;
  /** JSON configuration applied to the Tailwind Play CDN after it loads. */
  tailwindConfig?: Record<string, unknown>;
  resources: PlaygroundResource[];
  cssProcessing?: CssProcessing;
  plugins?: PlaygroundPluginConfig;
  /** Vetted, ordered Blocks scoped to a project file path. */
  filePlugins?: Record<string, PlaygroundPluginConfig>;
}

export const DEFAULT_PLAYGROUND_CONFIG: PlaygroundConfig = {
  html: "html", css: "css", javascript: "javascript", title: "",
  language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [], context: {}, tailwindConfig: {},
  plugins: DEFAULT_PLAYGROUND_PLUGINS,
};

export function playgroundConfig(project: SandboxProject): PlaygroundConfig {
  const candidateTailwindConfig = project.playground?.tailwindConfig;
  return {
    ...DEFAULT_PLAYGROUND_CONFIG,
    ...project.playground,
    cssProcessing: { ...DEFAULT_CSS_PROCESSING, ...project.playground?.cssProcessing },
    plugins: normalizePlaygroundPluginConfig(project.playground?.plugins),
    filePlugins: project.playground?.filePlugins ?? {},
    resources: project.playground?.resources ?? [],
    context: project.playground?.context ?? {},
    tailwindConfig: candidateTailwindConfig && !Array.isArray(candidateTailwindConfig) && typeof candidateTailwindConfig === "object" ? candidateTailwindConfig : {},
  };
}

export function tailwindRuntimeConfigScript(config: PlaygroundConfig): string {
  if (!Object.keys(config.tailwindConfig ?? {}).length) return "";
  const serialized = JSON.stringify(config.tailwindConfig);
  if (serialized.length > 20_000) return "";
  const json = serialized.replaceAll("<", "\\u003c");
  return `<script>tailwind.config = ${json};</script>`;
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function mergeTheme(base: Record<string, unknown>, overrides: Record<string, unknown>): Record<string, unknown> {
  const merged = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const previous = record(merged[key]);
    const next = record(value);
    merged[key] = previous && next ? mergeTheme(previous, next) : value;
  }
  return merged;
}

/** Build mode intentionally accepts a small, declarative subset of Tailwind's v3 JSON theme shape. */
export function tailwindBuildThemeCss(config: PlaygroundConfig): string {
  const root = record(config.tailwindConfig) ?? {};
  const invalid = (path: string): never => { throw new Error(`Build-time Tailwind supports only theme colors and screens; unsupported configuration at ${path}.`); };
  for (const key of Object.keys(root)) if (key !== "theme" && key !== "content") invalid(key);
  if (root.theme !== undefined && !record(root.theme)) invalid("theme");
  const theme = record(root.theme) ?? {};
  for (const key of Object.keys(theme)) if (!["colors", "screens", "extend"].includes(key)) invalid(`theme.${key}`);
  for (const key of ["colors", "screens"] as const) if (theme[key] !== undefined && !record(theme[key])) invalid(`theme.${key}`);
  if (theme.extend !== undefined && !record(theme.extend)) invalid("theme.extend");
  const extend = record(theme.extend) ?? {};
  for (const key of Object.keys(extend)) if (!["colors", "screens"].includes(key)) invalid(`theme.extend.${key}`);
  for (const key of ["colors", "screens"] as const) if (extend[key] !== undefined && !record(extend[key])) invalid(`theme.extend.${key}`);

  const declarations: string[] = [];
  const colors = mergeTheme(record(theme.colors) ?? {}, record(extend.colors) ?? {});
  const addColors = (entries: Record<string, unknown>, prefix: string[] = []) => {
    for (const [key, value] of Object.entries(entries)) {
      if (!/^[a-zA-Z0-9_-]+$/.test(key)) invalid(`theme.colors.${[...prefix, key].join(".")}`);
      if (typeof value === "string") {
        if (!value.trim() || value.length > 200 || /[{};<>\\]|\/\*/.test(value)) invalid(`theme.colors.${[...prefix, key].join(".")}`);
        const token = key.toLowerCase() === "default" && prefix.length ? prefix.join("-") : [...prefix, key].join("-");
        declarations.push(`--color-${token}: ${value.trim()};`);
      } else {
        const nested = record(value);
        if (!nested) return invalid(`theme.colors.${[...prefix, key].join(".")}`);
        addColors(nested, [...prefix, key]);
      }
    }
  };
  addColors(colors);

  const screens = { ...(record(theme.screens) ?? {}), ...(record(extend.screens) ?? {}) };
  for (const [name, value] of Object.entries(screens)) {
    if (!/^[a-zA-Z0-9_-]+$/.test(name) || (typeof value !== "string" && typeof value !== "number")) invalid(`theme.screens.${name}`);
    const length = String(value);
    if (!/^(?:0|\d+(?:\.\d+)?(?:px|rem|em))$/.test(length)) invalid(`theme.screens.${name}`);
    declarations.push(`--breakpoint-${name}: ${length};`);
  }
  return declarations.length ? `@theme {\n  ${declarations.join("\n  ")}\n}` : "";
}

export function tailwindBuildConfig(project: SandboxProject, config: PlaygroundConfig): PlaygroundConfig {
  const configFiles = project.files.filter(file => file.name.split("/").at(-1)?.toLowerCase() === "tailwind.config.json" && !file.content.startsWith("data:"));
  if (configFiles.length > 1) throw new Error("Build-time Tailwind found more than one tailwind.config.json file.");
  let fileConfig: Record<string, unknown> = {};
  const file = configFiles[0];
  if (file) {
    if (file.content.length > 20_000) throw new Error("tailwind.config.json must be 20 KB or smaller in build mode.");
    let parsed: unknown;
    try { parsed = JSON.parse(file.content); }
    catch { throw new Error("tailwind.config.json is not valid JSON."); }
    const value = record(parsed);
    if (!value) throw new Error("tailwind.config.json must contain a JSON object.");
    fileConfig = value;
  }
  const fileTheme = record(fileConfig.theme) ?? {};
  const settings = record(config.tailwindConfig) ?? {};
  const settingsTheme = record(settings.theme) ?? {};
  // Validate each source before merging so invalid values cannot disappear behind overrides.
  tailwindBuildThemeCss({ ...config, tailwindConfig: fileConfig });
  tailwindBuildThemeCss({ ...config, tailwindConfig: settings });
  const theme = mergeTheme(fileTheme, settingsTheme);
  return { ...config, tailwindConfig: { ...fileConfig, ...settings, theme } };
}

function tailwindFileExtension(filename: string): string {
  return filename.split(".").at(-1)?.toLowerCase() ?? "html";
}

export function safeResourceUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

/** Report only versions explicitly pinned in common CDN URL formats. */
export function resourceVersion(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "cdn.jsdelivr.net") {
      const match = parsed.pathname.match(/^\/npm\/(?:@[^/]+\/)?[^/@]+@(\d[^/]*)(?:\/|$)/);
      return match?.[1] ?? null;
    }
    if (parsed.hostname === "unpkg.com" || parsed.hostname === "esm.sh") {
      return parsed.pathname.match(/^\/(?:@[^/]+\/)?[^/@]+@(\d[^/]*)(?:\/|$)/)?.[1] ?? null;
    }
  } catch { /* not a versioned URL */ }
  return null;
}

export function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inlineCssExtension(language: string): string {
  return language === "stylus" ? "styl" : language;
}

function replaceMarkupBlock(source: string, block: InlineMarkupBlock, replacement: string): string {
  return source.slice(0, block.start) + replacement + source.slice(block.end);
}

export const PLAYGROUND_LIBRARIES: { name: string; kind: PlaygroundResource["kind"]; url: string; license: string }[] = [
  { name: "React 18", kind: "script", url: "https://unpkg.com/react@18.3.1/umd/react.production.min.js", license: "MIT" },
  { name: "React DOM 18", kind: "script", url: "https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js", license: "MIT" },
  { name: "jQuery 3", kind: "script", url: "https://code.jquery.com/jquery-3.7.1.min.js", license: "MIT" },
  { name: "Bootstrap 5 CSS", kind: "css", url: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css", license: "MIT" },
  { name: "Bootstrap 5 JS", kind: "script", url: "https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js", license: "MIT" },
  { name: "Chart.js 4", kind: "script", url: "https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.js", license: "MIT" },
  { name: "Three.js 0.180", kind: "module", url: "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js", license: "MIT" },
  { name: "GSAP 3", kind: "script", url: "https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist/gsap.min.js", license: "GSAP standard license" },
];

export function resourceTags(resources: PlaygroundResource[]): string {
  const seen = new Set<string>();
  return resources.filter(r => r.enabled).map(resource => {
    const url = safeResourceUrl(resource.url);
    if (!url) throw new Error("External resources must use an HTTPS URL without credentials.");
    const key = `${resource.kind}:${url}`;
    if (seen.has(key)) throw new Error(`Duplicate external ${resource.kind} resource: ${url}`);
    seen.add(key);
    const escaped = escapeAttribute(url);
    if (resource.kind === "css") return `<link data-lycium-resource="${escapeAttribute(resource.id)}" rel="stylesheet" href="${escaped}">`;
    if (resource.kind === "script") return `<script data-lycium-resource="${escapeAttribute(resource.id)}" src="${escaped}"></script>`;
    if (resource.kind === "module") return `<script data-lycium-resource="${escapeAttribute(resource.id)}" type="module" src="${escaped}"></script>`;
    return `<link rel="prefetch" href="${escaped}">`;
  }).join("\n");
}

function resolveVirtualSassPath(specifier: string, fromUrl: URL | null, projectFiles: SandboxProject["files"]): string | null {
  if (/^(?:https?:|\/\/)/i.test(specifier) || specifier.startsWith("sass:")) return null;
  const baseDir = fromUrl && fromUrl.protocol === "lycium-sass:"
    ? decodeURIComponent(fromUrl.pathname).replace(/^\/+/, "").split("/").slice(0, -1).join("/")
    : "";
  const parts = (baseDir ? `${baseDir}/${specifier}` : specifier).replaceAll("\\", "/").split("/");
  const cleanParts: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") cleanParts.pop();
    else cleanParts.push(part);
  }
  const normalized = cleanParts.join("/");
  const fileParts = normalized.split("/");
  const last = fileParts.pop() ?? "";
  const dir = fileParts.join("/");
  const prefix = dir ? `${dir}/` : "";
  const candidates = [
    normalized,
    `${normalized}.scss`,
    `${normalized}.sass`,
    `${normalized}.css`,
    `${prefix}_${last}.scss`,
    `${prefix}_${last}.sass`,
  ];
  const fileSet = new Set(projectFiles.filter(f => !f.content.startsWith("data:")).map(f => f.name));
  return candidates.find(c => fileSet.has(c)) ?? null;
}

/** Transform only the preview copy. The user's original files remain authoritative. */
export async function preparePlaygroundProject(
  project: SandboxProject,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<SandboxProject> {
  options.signal?.throwIfAborted();
  const config = playgroundConfig(project);
  const inlineBlocksByFile = new Map<string, InlineMarkupBlock[]>();
  if (config.html === "html") {
    for (const file of project.files) {
      if (file.lang !== "html" || file.content.startsWith("data:") || !/\.html?$/i.test(file.name)) continue;
      const blocks = findInlineMarkupBlocks(file.content);
      if (blocks.length) inlineBlocksByFile.set(file.id, blocks);
    }
  }
  if (!project.playground && !(project.tailwind && project.tailwindMode === "build") && !project.packages.some(pkg => /^solid-js(?:@|$)/.test(pkg)) && !inlineBlocksByFile.size &&
    !project.files.some(f => !f.content.startsWith("data:") && /\.(md|markdown|pug|njk|nunjucks|mjml|scss|sass|less|styl|coffee)$/i.test(f.name))) return project;
  const authoredSourceId = await studioProjectRevisionId(project);
  const preparationTrace: ProcessorTrace[] = [];
  let executionOrder = 0;
  const execute = async (processor: string, sourceFile: string, inputPath: string, inputContent: string, configuration: Record<string, unknown>, transform: () => Promise<{ path: string; content: string }>, authoredSourceFile = sourceFile) => {
    const order = ++executionOrder;
    const started = performance.now();
    const base = { processor, version: getProcessor(processor)?.version ?? "internal-v1", sourceFile: authoredSourceFile, order,
      input: inspectableArtifact(inputPath, inputContent), configuration };
    try {
      const output = await transform();
      preparationTrace.push({ ...base, output: inspectableArtifact(output.path, output.content), durationMs: performance.now() - started, status: "executed", diagnostics: [] });
      return output;
    } catch (error) {
      preparationTrace.push({ ...base, durationMs: performance.now() - started, status: "failed", diagnostics: [error instanceof Error ? error.message : String(error)] });
      throw error;
    }
  };
  const babelPlugins = config.plugins?.babel ?? [];
  const postcssPlugins = config.plugins?.postcss ?? [];
  const inlineStyleSources = new Map<string, { htmlFileId: string; sourceFile: string; placeholder: string }>();
  const inlineStyleIds = new Set<string>();
  const addedInlineStyles: SandboxProject["files"] = [];
  const markupFiles = await Promise.all(project.files.map(async file => {
    const blocks = inlineBlocksByFile.get(file.id);
    if (!blocks) return file;
    const replacements: { block: InlineMarkupBlock; content: string }[] = [];
    for (const block of blocks) {
      options.signal?.throwIfAborted();
      if (block.tag === "script") {
        replacements.push({ block, content: asInlineModule(block.opening, block.language) + block.content + block.closing });
        continue;
      }
      if (block.tag === "div") {
        const processor = block.language === "md" || block.language === "markdown" ? "proc/markdown"
          : block.language === "pug" ? "proc/pug" : "proc/nunjucks";
        const output = await execute(processor, file.name, `${file.name}#inline:${block.language}:${block.contentLine}`, block.content,
          { inline: true, language: block.language, context: config.context }, async () => {
            if (block.language === "md" || block.language === "markdown") {
              const { marked } = await import("marked");
              return { path: file.name, content: await marked.parse(block.content) };
            }
            if (block.language === "pug") {
              const { compilePlaygroundPug } = await import("./playgroundPug");
              return { path: file.name, content: await compilePlaygroundPug(block.content) };
            }
            const { compilePlaygroundNunjucks } = await import("./playgroundNunjucks");
            return { path: file.name, content: compilePlaygroundNunjucks(block.content, file.name, project.files, config.context) };
          });
        replacements.push({ block, content: withoutInlineLanguage(block.opening) + output.content + block.closing });
        continue;
      }

      const id = `inline-css-${crypto.randomUUID()}`;
      const placeholder = `__RUNIUM_INLINE_STYLE_${crypto.randomUUID()}__`;
      const extension = inlineCssExtension(block.language);
      const folder = file.name.split("/").slice(0, -1).join("/");
      const name = `${folder ? folder + "/" : ""}runium_inline_${crypto.randomUUID()}.${extension}`;
      addedInlineStyles.push({ id, name, lang: "css", content: block.content });
      inlineStyleIds.add(id);
      inlineStyleSources.set(id, { htmlFileId: file.id, sourceFile: file.name, placeholder });
      replacements.push({ block, content: withoutInlineLanguage(block.opening) + placeholder + block.closing });
    }
    let content = file.content;
    for (const replacement of replacements.sort((left, right) => right.block.start - left.block.start)) {
      content = replaceMarkupBlock(content, replacement.block, replacement.content);
    }
    return { ...file, content };
  }));
  const buildProject = { ...project, files: [...markupFiles, ...addedInlineStyles] };
  let files = await Promise.all(buildProject.files.map(async file => {
    options.signal?.throwIfAborted();
    if (file.content.startsWith("data:")) return file;
    const lowerName = file.name.toLowerCase();
    const localPlugins = config.filePlugins?.[file.name];
    const applyFileCss = async (content: string, filename: string) => localPlugins?.postcss.some(plugin => plugin.enabled)
      ? (await execute("proc/postcss", file.name, filename, content, { plugins: localPlugins.postcss }, async () => ({ path: filename,
        content: await runPlaygroundPostcssPlugins(content, filename, localPlugins.postcss, options) }))).content
      : content;
    if (file.lang === "html" && (config.html === "pug" || lowerName.endsWith(".pug"))) {
      const { compilePlaygroundPug } = await import("./playgroundPug");
      const output = await execute("proc/pug", file.name, file.name, file.content, {}, async () => ({ path: file.name.replace(/\.[^.]+$/, ".html"), content: await compilePlaygroundPug(file.content) }));
      return { ...file, name: output.path, content: output.content };
    }
    if (file.lang === "html" && /\.(?:njk|nunjucks)$/i.test(lowerName)) {
      const { compilePlaygroundNunjucks } = await import("./playgroundNunjucks");
      const output = await execute("proc/nunjucks", file.name, file.name, file.content, { context: config.context }, async () => ({ path: file.name.replace(/\.[^.]+$/, ".html"), content: compilePlaygroundNunjucks(file.content, file.name, buildProject.files, config.context) }));
      return { ...file, name: output.path, content: output.content };
    }
    if (file.lang === "html" && /\.mjml$/i.test(lowerName)) {
      const { compilePlaygroundMjml } = await import("./playgroundMjml");
      const output = await execute("proc/mjml", file.name, file.name, file.content, {}, async () => ({ path: file.name.replace(/\.[^.]+$/, ".html"), content: await compilePlaygroundMjml(file.content, file.name) }));
      return { ...file, name: output.path, content: output.content };
    }
    if (file.lang === "html" && (config.html === "markdown" || /\.(?:md|markdown)$/i.test(lowerName))) {
      const { marked } = await import("marked");
      const output = await execute("proc/markdown", file.name, file.name, file.content, {}, async () => ({ path: file.name.replace(/\.[^.]+$/, ".html"), content: await marked.parse(file.content) }));
      return { ...file, name: output.path, content: output.content };
    }
    const cssExt = lowerName.endsWith(".scss") ? "scss" : lowerName.endsWith(".sass") ? "sass" : lowerName.endsWith(".less") ? "less" : lowerName.endsWith(".styl") ? "stylus" : null;
    const effectiveCss = cssExt ?? (file.name === "styles.css" || config.css !== "css" ? config.css : "css");
    if (file.lang === "css" && effectiveCss !== "css") {
      // Skip Sass/SCSS partials (_name.scss) from standalone CSS output; they are imported by entry stylesheets.
      if ((effectiveCss === "scss" || effectiveCss === "sass") && /^_/.test(file.name.split("/").at(-1) ?? "")) {
        return { ...file, content: "" };
      }
      if (effectiveCss === "stylus") {
        const { compilePlaygroundStylus } = await import("./playgroundStylus");
        const name = file.name.replace(/\.[^.]+$/, ".css");
        const output = await execute("proc/stylus", file.name, file.name, file.content, {}, async () => ({ path: name, content: await compilePlaygroundStylus(file.content) }));
        return { ...file, name, content: await applyFileCss(output.content, name) };
      }
      if (effectiveCss === "less") {
        if (/@(?:import|plugin)\b/i.test(file.content)) throw new Error("Less imports and plugins are unavailable in the browser playground.");
        const less = (await import("less")).default;
        const result = await less.render(file.content, { javascriptEnabled: false });
        const name = file.name.replace(/\.[^.]+$/, ".css");
        const output = await execute("proc/less", file.name, file.name, file.content, { javascriptEnabled: false }, async () => ({ path: name, content: result.css }));
        return { ...file, name, content: await applyFileCss(output.content, name) };
      }
      if (/@(?:import|use|forward)\s+["'](?:https?:|\/\/)/i.test(file.content)) throw new Error("External Sass URL imports are unavailable in the browser playground.");
      const sass = await import("sass");
      const result = sass.compileString(file.content, {
        syntax: effectiveCss === "sass" ? "indented" : "scss",
        importers: [{
          canonicalize(url, context) {
            if (url.startsWith("sass:")) return null;
            const resolved = resolveVirtualSassPath(url, context.containingUrl, buildProject.files);
            return resolved ? new URL(`lycium-sass:///${encodeURIComponent(resolved)}`) : null;
          },
          load(canonicalUrl) {
            const path = decodeURIComponent(canonicalUrl.pathname.replace(/^\/+/, ""));
            const target = buildProject.files.find(f => f.name === path);
            if (!target) return null;
            return { contents: target.content, syntax: path.endsWith(".sass") ? "indented" : path.endsWith(".css") ? "css" : "scss" };
          },
        }],
      });
      const name = file.name.replace(/\.[^.]+$/, ".css");
      const output = await execute(`proc/${effectiveCss}`, file.name, file.name, file.content, { syntax: effectiveCss }, async () => ({ path: name, content: result.css }));
      return { ...file, name, content: await applyFileCss(output.content, name) };
    }
    if (file.lang === "css") return { ...file, content: await applyFileCss(file.content, file.name) };
    if (file.lang === "js") {
      let nextFile = file;
      if (config.javascript === "coffee" && (file.name === "script.js" || /\.coffee$/i.test(file.name))) {
        const coffee = await import("coffeescript");
        const output = await execute("proc/coffeescript", file.name, file.name, file.content, { bare: true }, async () => ({ path: file.name.replace(/\.coffee$/i, ".js"), content: coffee.compile(file.content, { bare: true }) }));
        nextFile = { ...file, name: output.path, content: output.content };
      } else if (config.javascript !== "javascript" && config.javascript !== "coffee" && file.name === "script.js") {
        nextFile = { ...file, name: `script.${{ typescript: "ts", jsx: "jsx", tsx: "tsx" }[config.javascript]}` };
      }
      if (project.packages.some(pkg => /^solid-js(?:@|$)/.test(pkg)) && /\.(?:jsx|tsx)$/i.test(nextFile.name)) {
        const { compileStudioSolid } = await import("../../runtime/codeStudioSolid");
        const output = await execute("proc/solid", file.name, nextFile.name, nextFile.content, {}, async () => ({ path: nextFile.name, content: await compileStudioSolid(nextFile.content, nextFile.name) }));
        nextFile = { ...nextFile, content: output.content };
      }
      const fileBabelPlugins = [...babelPlugins, ...(localPlugins?.babel ?? [])];
      if (fileBabelPlugins.some(plugin => plugin.enabled) && /\.[cm]?[jt]sx?$/i.test(nextFile.name) && !/\.d\.[cm]?ts$/i.test(nextFile.name)) {
        const output = await execute("proc/babel", file.name, nextFile.name, nextFile.content, { plugins: fileBabelPlugins }, async () => ({ path: nextFile.name,
          content: await runPlaygroundBabelPlugins(nextFile.content, nextFile.name, fileBabelPlugins, options) }));
        return { ...nextFile, content: output.content };
      }
      return nextFile;
    }
    return file;
  }));
  const renamedEntry = project.entryFile === "script.js" ? files.find(f => f.id === project.files.find(o => o.name === "script.js")?.id)?.name : project.entryFile;
  const processing = config.cssProcessing ?? DEFAULT_CSS_PROCESSING;
  if (processing.prefixes || processing.nesting || processing.reset !== "none" || postcssPlugins.some(plugin => plugin.enabled)) {
    const cssFiles = files.filter(f => f.lang === "css" && !f.content.startsWith("data:") && !inlineStyleIds.has(f.id));
    const cssInput = cssFiles.map(f => f.content).join("\n");
    if (cssFiles.length) {
      const first = cssFiles[0]!;
      const content = (await execute("proc/css-processing", first.name, "styles.css", cssInput,
        { processing, plugins: postcssPlugins }, async () => ({ path: "styles.css", content: await processPlaygroundCss(cssInput, processing, "styles.css", postcssPlugins, options) }))).content;
      files = files.map(file => file.id === first.id ? { ...file, content } : file)
        .filter(file => file.lang !== "css" || file.content.startsWith("data:") || file.id === first.id || inlineStyleIds.has(file.id));
    }
  }

  if (inlineStyleSources.size) {
    const inlineCss = new Map(files.filter(file => inlineStyleIds.has(file.id)).map(file => [file.id, file.content]));
    for (const [id, origin] of inlineStyleSources) {
      let css = inlineCss.get(id);
      if (css === undefined) throw new Error(`Inline stylesheet processor output is missing for ${origin.sourceFile}.`);
      if (processing.prefixes || processing.nesting || processing.reset !== "none" || postcssPlugins.some(plugin => plugin.enabled)) {
        css = await processPlaygroundCss(css, processing, origin.sourceFile, postcssPlugins, options);
      }
      const safeCss = css.replace(/<\/style/gi, "<\\/style");
      files = files.map(file => file.id === origin.htmlFileId
        ? { ...file, content: file.content.replace(origin.placeholder, safeCss) }
        : file);
    }
    files = files.filter(file => !inlineStyleIds.has(file.id));
  }

  if (project.tailwind && project.tailwindMode === "build") {
    if (config.css !== "css" || files.some(file => /\.(?:scss|sass|less|styl)$/i.test(file.name)) ||
      [...inlineBlocksByFile.values()].flat().some(block => block.tag === "style" && block.language !== "css")) {
      throw new Error("Tailwind CSS v4 build mode does not support Sass, Less, or Stylus stylesheets. Use plain CSS for the Tailwind build.");
    }
    const output = await execute("proc/tailwindcss", "project", "tailwind.input", JSON.stringify({
      files: files.filter(file => !file.content.startsWith("data:")).map(file => ({ name: file.name, content: file.content })),
      config: config.tailwindConfig ?? {},
    }), { mode: "build", tailwindVersion: "4.3.5", configSubset: ["theme.colors", "theme.extend.colors", "theme.screens", "theme.extend.screens"] }, async () => {
      const inputBytes = new TextEncoder().encode(files.filter(file => !file.content.startsWith("data:")).map(file => file.content).join("\n")).byteLength;
      if (inputBytes > 2 * 1024 * 1024) throw new Error("Tailwind build input exceeds the 2 MiB browser compiler limit.");
      const buildConfig = tailwindBuildConfig(project, config);
      const themeCss = tailwindBuildThemeCss(buildConfig);
      const { generateTailwindCSS, getTailwindClasses } = await import("tailwindcss-iso/browser");
      const candidates = new Set<string>();
      const sourceByExtension = new Map<string, string[]>();
      for (const file of files) {
        if (file.content.startsWith("data:") || file.name.split("/").at(-1)?.toLowerCase() === "tailwind.config.json") continue;
        const extension = tailwindFileExtension(file.name);
        sourceByExtension.set(extension, [...(sourceByExtension.get(extension) ?? []), file.content]);
      }
      for (const [extension, sources] of sourceByExtension) {
        options.signal?.throwIfAborted();
        const found = await getTailwindClasses({ content: sources.join("\n"), extension });
        for (const candidate of found) candidates.add(typeof candidate === "string" ? candidate : candidate.candidate);
      }
      const authoredCssFiles = files.filter(file => file.lang === "css" && !file.content.startsWith("data:"));
      const authoredCss = authoredCssFiles.map(file => file.content.replace(/@import\s+["']tailwindcss(?:\/[^"']*)?["']\s*;?/gi, ""));
      if (authoredCss.some(content => /@(?:config|plugin)\b/i.test(content))) throw new Error("Tailwind @config and @plugin directives load executable modules and are not supported in the browser build. Use JSON theme colors/screens or CSS @theme instead.");
      if (authoredCss.some(content => /@import\s+["'](?!tailwindcss(?:\/[^"']*)?["'])/i.test(content))) {
        throw new Error("Build-time Tailwind does not support CSS @import directives. Link project CSS files from HTML instead.");
      }
      const sourceCss = [
        '@import "tailwindcss";',
        themeCss,
        ...authoredCssFiles.map(file => `@import ${JSON.stringify(`/__runium_project__/${file.name.split("/").map(encodeURIComponent).join("/")}`)};`),
      ].filter(Boolean).join("\n");
      const { compile } = await import("tailwindcss");
      const { loadTailwindCSS } = await import("tailwindcss-iso/browser");
      const compiler = await compile(sourceCss, {
        base: "/",
        from: "runium-project/__runium_tailwind_build__.css",
        loadStylesheet: async (id, base) => {
          const importedPath = decodeURIComponent(id.split("?")[0] ?? "").replaceAll("\\", "/");
          const source = authoredCssFiles.find(file => importedPath === `/__runium_project__/${file.name}` || importedPath.endsWith(`/__runium_project__/${file.name}`));
          if (!source) return loadTailwindCSS(id, base);
          return { path: `runium-project/${source.name}`, base: "/", content: source.content.replace(/@import\s+["']tailwindcss(?:\/[^"']*)?["']\s*;?/gi, "") };
        },
        loadModule: async () => { throw new Error("External Tailwind modules are not supported in the browser build."); },
      });
      const generated = compiler.build([...candidates]);
      const sourceMap = serializeTailwindSourceMap(compiler.buildSourceMap(), "__runium_tailwind_generated__.css");
      const output = inlineTailwindSourceMap(generated, sourceMap);
      if (new TextEncoder().encode(output).byteLength > 4 * 1024 * 1024) throw new Error("Generated Tailwind CSS and source map exceed the 4 MiB browser compiler limit.");
      return { path: "__runium_tailwind_generated__.css", content: output };
    });
    files = [...files, { id: crypto.randomUUID(), name: output.path, lang: "css", content: output.content }];
  }
  return { ...project, files, entryFile: renamedEntry, preparationTrace, authoredSourceId };
}
