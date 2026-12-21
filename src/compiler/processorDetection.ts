import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { playgroundConfig } from "../components/Utilities/playgroundPipeline";

export interface DetectedFileProcessors {
  fileId: string;
  filename: string;
  lang: "html" | "css" | "js";
  processorIds: string[];
  detectedBy: "extension" | "override" | "config" | "content";
}

export interface ProjectDetectionReport {
  files: DetectedFileProcessors[];
  activeProcessors: string[];
  configFiles: string[];
}

const EXTENSION_PROCESSORS: Record<string, string[]> = {
  ".md": ["proc/markdown"],
  ".markdown": ["proc/markdown"],
  ".pug": ["proc/pug"],
  ".njk": ["proc/nunjucks"],
  ".nunjucks": ["proc/nunjucks"],
  ".mjml": ["proc/mjml"],
  ".scss": ["proc/scss"],
  ".sass": ["proc/sass"],
  ".less": ["proc/less"],
  ".styl": ["proc/stylus"],
  ".coffee": ["proc/coffeescript"],
  ".vue": ["proc/vue"],
  ".svelte": ["proc/svelte"],
  ".ts": ["proc/esbuild"],
  ".mts": ["proc/esbuild"],
  ".cts": ["proc/esbuild"],
  ".tsx": ["proc/esbuild"],
  ".jsx": ["proc/esbuild"],
  ".js": ["proc/esbuild"],
  ".mjs": ["proc/esbuild"],
  ".cjs": ["proc/esbuild"],
};

const RECOGNIZED_CONFIG_FILES = new Set([
  "tsconfig.json",
  "package.json",
  ".prettierrc",
  ".prettierrc.json",
  "babel.config.json",
  ".babelrc",
  "postcss.config.json",
  "tailwind.config.json",
  ".browserslistrc",
]);

export function detectFileProcessors(
  file: SandboxProject["files"][number],
  project: SandboxProject,
): DetectedFileProcessors {
  const config = playgroundConfig(project);
  const lower = file.name.toLowerCase();
  const extMatch = Object.keys(EXTENSION_PROCESSORS).find(ext => lower.endsWith(ext));
  const hasBabelPlugins = Boolean(config.plugins?.babel.some(p => p.enabled));
  const hasPostcssPlugins = Boolean(config.plugins?.postcss.some(p => p.enabled) || config.cssProcessing?.nesting);
  const hasPrefixes = Boolean(config.cssProcessing?.prefixes);

  // Explicit Classic global overrides for default entry files
  if (file.lang === "html" && config.html !== "html" && (file.name === "index.html" || !extMatch)) {
    return {
      fileId: file.id,
      filename: file.name,
      lang: file.lang,
      processorIds: [config.html === "markdown" ? "proc/markdown" : "proc/pug"],
      detectedBy: "override",
    };
  }
  if (file.lang === "css" && config.css !== "css" && (file.name === "styles.css" || !extMatch)) {
    const ids = [`proc/${config.css}`];
    if (hasPostcssPlugins) ids.push("proc/postcss");
    if (hasPrefixes) ids.push("proc/lightningcss");
    return { fileId: file.id, filename: file.name, lang: file.lang, processorIds: ids, detectedBy: "override" };
  }
  if (file.lang === "js" && config.javascript !== "javascript" && file.name === "script.js") {
    const ids = config.javascript === "coffee" ? ["proc/coffeescript"] : [];
    if (hasBabelPlugins) ids.push("proc/babel");
    ids.push("proc/esbuild");
    return { fileId: file.id, filename: file.name, lang: file.lang, processorIds: ids, detectedBy: "override" };
  }

  // Automatic extension-based detection for multifile / mixed-technology projects
  if (extMatch) {
    const ids = [...EXTENSION_PROCESSORS[extMatch]!];
    if (/\.(scss|sass|less|styl)$/i.test(lower)) {
      if (hasPostcssPlugins) ids.push("proc/postcss");
      if (hasPrefixes) ids.push("proc/lightningcss");
    } else if (/\.[cm]?[jt]sx?$/i.test(lower) && hasBabelPlugins) {
      ids.unshift("proc/babel");
    }
    return { fileId: file.id, filename: file.name, lang: file.lang, processorIds: ids, detectedBy: "extension" };
  }

  if (lower.endsWith(".css")) {
    const ids: string[] = [];
    if (hasPostcssPlugins) ids.push("proc/postcss");
    if (hasPrefixes) ids.push("proc/lightningcss");
    return { fileId: file.id, filename: file.name, lang: file.lang, processorIds: ids, detectedBy: "extension" };
  }

  return { fileId: file.id, filename: file.name, lang: file.lang, processorIds: [], detectedBy: "extension" };
}

export function detectProjectProcessors(project: SandboxProject): ProjectDetectionReport {
  const files: DetectedFileProcessors[] = [];
  const active = new Set<string>();
  const configFiles: string[] = [];

  for (const file of project.files) {
    if (file.content.startsWith("data:")) continue;
    const base = file.name.split("/").at(-1)?.toLowerCase() ?? "";
    if (RECOGNIZED_CONFIG_FILES.has(base)) configFiles.push(file.name);
    const detected = detectFileProcessors(file, project);
    const local = playgroundConfig(project).filePlugins?.[file.name];
    if (local) {
      const localIds = [...local.babel, ...local.postcss].filter(plugin => plugin.enabled).map(plugin => plugin.pluginId);
      detected.processorIds = [...localIds, ...detected.processorIds];
      if (localIds.length) detected.detectedBy = "override";
    }
    files.push(detected);
    for (const id of detected.processorIds) active.add(id);
  }

  if (project.tailwind && project.tailwindMode === "build") active.add("proc/tailwindcss");

  return { files, activeProcessors: [...active], configFiles };
}
