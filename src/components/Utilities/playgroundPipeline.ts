import { DEFAULT_CSS_PROCESSING, processPlaygroundCss, type CssProcessing } from "./playgroundCssProcessing";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { runPlaygroundBabelPlugins } from "./playgroundBabel";
import { runPlaygroundPostcssPlugins } from "./playgroundPostcss";
import { DEFAULT_PLAYGROUND_PLUGINS, normalizePlaygroundPluginConfig, type PlaygroundPluginConfig } from "./playgroundPlugins";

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
  resources: PlaygroundResource[];
  cssProcessing?: CssProcessing;
  plugins?: PlaygroundPluginConfig;
  /** Vetted, ordered Blocks scoped to a project file path. */
  filePlugins?: Record<string, PlaygroundPluginConfig>;
}

export const DEFAULT_PLAYGROUND_CONFIG: PlaygroundConfig = {
  html: "html", css: "css", javascript: "javascript", title: "",
  language: "en", htmlClass: "", bodyClass: "", head: "", viewport: true, resources: [],
  plugins: DEFAULT_PLAYGROUND_PLUGINS,
};

export function playgroundConfig(project: SandboxProject): PlaygroundConfig {
  return {
    ...DEFAULT_PLAYGROUND_CONFIG,
    ...project.playground,
    cssProcessing: { ...DEFAULT_CSS_PROCESSING, ...project.playground?.cssProcessing },
    plugins: normalizePlaygroundPluginConfig(project.playground?.plugins),
    filePlugins: project.playground?.filePlugins ?? {},
    resources: project.playground?.resources ?? [],
  };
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
  if (!project.playground && !project.packages.some(pkg => /^solid-js(?:@|$)/.test(pkg)) && !project.files.some(f => !f.content.startsWith("data:") && /\.(md|markdown|pug|njk|nunjucks|mjml|scss|sass|less|styl|coffee)$/i.test(f.name))) return project;
  const babelPlugins = config.plugins?.babel ?? [];
  const postcssPlugins = config.plugins?.postcss ?? [];
  const files = await Promise.all(project.files.map(async file => {
    options.signal?.throwIfAborted();
    if (file.content.startsWith("data:")) return file;
    const lowerName = file.name.toLowerCase();
    const localPlugins = config.filePlugins?.[file.name];
    const applyFileCss = async (content: string, filename: string) => localPlugins?.postcss.some(plugin => plugin.enabled)
      ? runPlaygroundPostcssPlugins(content, filename, localPlugins.postcss, options)
      : content;
    if (file.lang === "html" && (config.html === "pug" || lowerName.endsWith(".pug"))) {
      const { compilePlaygroundPug } = await import("./playgroundPug");
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".html"), content: await compilePlaygroundPug(file.content) };
    }
    if (file.lang === "html" && /\.(?:njk|nunjucks)$/i.test(lowerName)) {
      const { compilePlaygroundNunjucks } = await import("./playgroundNunjucks");
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".html"), content: compilePlaygroundNunjucks(file.content, file.name, project.files) };
    }
    if (file.lang === "html" && /\.mjml$/i.test(lowerName)) {
      const { compilePlaygroundMjml } = await import("./playgroundMjml");
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".html"), content: await compilePlaygroundMjml(file.content, file.name) };
    }
    if (file.lang === "html" && (config.html === "markdown" || /\.(?:md|markdown)$/i.test(lowerName))) {
      const { marked } = await import("marked");
      return { ...file, name: file.name.replace(/\.[^.]+$/, ".html"), content: await marked.parse(file.content) };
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
        return { ...file, name, content: await applyFileCss(await compilePlaygroundStylus(file.content), name) };
      }
      if (effectiveCss === "less") {
        if (/@(?:import|plugin)\b/i.test(file.content)) throw new Error("Less imports and plugins are unavailable in the browser playground.");
        const less = (await import("less")).default;
        const result = await less.render(file.content, { javascriptEnabled: false });
        const name = file.name.replace(/\.[^.]+$/, ".css");
        return { ...file, name, content: await applyFileCss(result.css, name) };
      }
      if (/@(?:import|use|forward)\s+["'](?:https?:|\/\/)/i.test(file.content)) throw new Error("External Sass URL imports are unavailable in the browser playground.");
      const sass = await import("sass");
      const result = sass.compileString(file.content, {
        syntax: effectiveCss === "sass" ? "indented" : "scss",
        importers: [{
          canonicalize(url, context) {
            if (url.startsWith("sass:")) return null;
            const resolved = resolveVirtualSassPath(url, context.containingUrl, project.files);
            return resolved ? new URL(`lycium-sass:///${encodeURIComponent(resolved)}`) : null;
          },
          load(canonicalUrl) {
            const path = decodeURIComponent(canonicalUrl.pathname.replace(/^\/+/, ""));
            const target = project.files.find(f => f.name === path);
            if (!target) return null;
            return { contents: target.content, syntax: path.endsWith(".sass") ? "indented" : path.endsWith(".css") ? "css" : "scss" };
          },
        }],
      });
      const name = file.name.replace(/\.[^.]+$/, ".css");
      return { ...file, name, content: await applyFileCss(result.css, name) };
    }
    if (file.lang === "css") return { ...file, content: await applyFileCss(file.content, file.name) };
    if (file.lang === "js") {
      let nextFile = file;
      if (config.javascript === "coffee" && (file.name === "script.js" || /\.coffee$/i.test(file.name))) {
        const coffee = await import("coffeescript");
        nextFile = { ...file, name: file.name.replace(/\.coffee$/i, ".js"), content: coffee.compile(file.content, { bare: true }) };
      } else if (config.javascript !== "javascript" && config.javascript !== "coffee" && file.name === "script.js") {
        nextFile = { ...file, name: `script.${{ typescript: "ts", jsx: "jsx", tsx: "tsx" }[config.javascript]}` };
      }
      if (project.packages.some(pkg => /^solid-js(?:@|$)/.test(pkg)) && /\.(?:jsx|tsx)$/i.test(nextFile.name)) {
        const { compileStudioSolid } = await import("../../runtime/codeStudioSolid");
        nextFile = { ...nextFile, content: await compileStudioSolid(nextFile.content, nextFile.name) };
      }
      const fileBabelPlugins = [...babelPlugins, ...(localPlugins?.babel ?? [])];
      if (fileBabelPlugins.some(plugin => plugin.enabled) && /\.[cm]?[jt]sx?$/i.test(nextFile.name) && !/\.d\.[cm]?ts$/i.test(nextFile.name)) {
        const transformed = await runPlaygroundBabelPlugins(nextFile.content, nextFile.name, fileBabelPlugins, options);
        return { ...nextFile, content: transformed };
      }
      return nextFile;
    }
    return file;
  }));
  const renamedEntry = project.entryFile === "script.js" ? files.find(f => f.id === project.files.find(o => o.name === "script.js")?.id)?.name : project.entryFile;
  const processing = config.cssProcessing ?? DEFAULT_CSS_PROCESSING;
  if (processing.prefixes || processing.nesting || processing.reset !== "none" || postcssPlugins.some(plugin => plugin.enabled)) {
    const cssFiles = files.filter(f => f.lang === "css" && !f.content.startsWith("data:"));
    const content = await processPlaygroundCss(cssFiles.map(f => f.content).join("\n"), processing, "styles.css", postcssPlugins, options);
    if (cssFiles.length) {
      const first = cssFiles[0];
      return { ...project, entryFile: renamedEntry, files: files.filter(f => f.lang !== "css" || f.content.startsWith("data:") || f.id === first.id).map(f => f.id === first.id ? { ...f, content } : f) };
    }
    files.push({ id: "processed-css", name: "styles.css", lang: "css", content });
  }
  return { ...project, files, entryFile: renamedEntry };
}
