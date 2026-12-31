import esbuildWasmUrl from "esbuild-wasm/esbuild.wasm?url";
import { createBuildPlan } from "../../compiler/buildPlanner";
import { VirtualBuildFs } from "../../compiler/virtualBuildFs";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { SourceMapConsumer, type RawSourceMap } from "source-map-js";
import { parseCsv } from "./csvJsonModel";
import { studioBuildConfig, studioAliasPaths } from "./codeStudioBuildConfig";
import { studioCdnUrl, studioPackageStylesheetUrl } from "../../runtime/codeStudioCdnUrl";
import { inspectStudioDependencies } from "../../runtime/codeStudioDependencies";
import { resolveStudioModuleAssets } from "../../runtime/codeStudioModuleAssets";
import { studioProjectRevisionId, studioSha256Hex } from "../../runtime/codeStudioRevision";
import type { ProcessorTrace } from "../../compiler/processorTrace";

type EsbuildBrowser = typeof import("esbuild-wasm");
export type StudioBuildGraph = { inputs: { path: string; bytes: number; imports: { path: string; external: boolean; kind: string }[] }[]; outputs: { path: string; bytes: number }[] };
export type StudioBuildManifest = {
  buildId: string;
  sourceId: string;
  createdAt: string;
  status: "complete";
  elapsedMs: number;
  executed: { processor: string; order: number; durationMs: number; trace?: ProcessorTrace }[];
  reusedFromBuildId?: string;
  cacheHit?: "exact" | "dependency-graph";
  sources: string[];
  artifacts: { path: string; kind: string; bytes: number; sha256: string }[];
  plan: ReturnType<typeof createBuildPlan>["nodes"];
  diagnostics: ReturnType<typeof createBuildPlan>["diagnostics"];
};
export type StudioCompiledProject = SandboxProject & { buildGraph?: StudioBuildGraph; buildManifest?: StudioBuildManifest };
let esbuildPromise: Promise<EsbuildBrowser> | undefined;

async function completeDocumentBuild(project: SandboxProject, started: number, overrides: Partial<SandboxProject> = {}): Promise<StudioCompiledProject> {
  const sourceId = project.authoredSourceId ?? await studioProjectRevisionId(project);
  const builtProject = { ...project, ...overrides };
  const vfs = new VirtualBuildFs(builtProject);
  for (const file of builtProject.files) {
    const processors = (project.preparationTrace ?? []).filter(trace => trace.sourceFile === file.name || trace.processor === "proc/tailwindcss").map(trace => trace.processor);
    if (file.content.startsWith("data:")) {
      vfs.writeArtifact({ path: file.name, kind: "asset", content: file.content, processors });
    } else if (file.lang === "html" || file.lang === "css" || file.lang === "js") {
      vfs.writeArtifact({ path: file.name, kind: file.lang, content: file.content, processors });
    }
  }
  const plan = createBuildPlan(builtProject);
  const buildManifest: StudioBuildManifest = {
    buildId: crypto.randomUUID(), sourceId, createdAt: new Date().toISOString(), status: "complete", elapsedMs: performance.now() - started,
    executed: (project.preparationTrace ?? []).map(trace => ({ processor: trace.processor, order: trace.order, durationMs: trace.durationMs, trace })),
    sources: vfs.listSources(),
    artifacts: await Promise.all(vfs.listArtifacts().map(async ({ path, kind, bytes, content }) => ({ path, kind, bytes, sha256: await studioSha256Hex(new TextEncoder().encode(content)) }))),
    plan: plan.nodes,
    diagnostics: plan.diagnostics,
  };
  return { ...builtProject, buildManifest };
}

async function loadEsbuild() {
  esbuildPromise ??= import("esbuild-wasm").then(async (esbuild) => {
    const wasmURL = esbuildWasmUrl;
    await esbuild.initialize({ wasmURL, worker: typeof window !== "undefined" });
    return esbuild;
  });
  return esbuildPromise;
}

const loaders: Record<string, string> = {
  js: "js", mjs: "js", cjs: "js", jsx: "jsx",
  ts: "ts", mts: "ts", cts: "ts", tsx: "tsx",
  json: "json", csv: "json", css: "css", txt: "text",
};
const assetLoader: Record<string, string> = {
  svg: "dataurl", png: "dataurl", jpg: "dataurl", jpeg: "dataurl", gif: "dataurl", webp: "dataurl", avif: "dataurl", woff: "dataurl", woff2: "dataurl", ttf: "dataurl", ico: "dataurl", mp3: "dataurl", wav: "dataurl", mp4: "dataurl", webm: "dataurl", ogg: "dataurl", flac: "dataurl", pdf: "dataurl", otf: "dataurl", glb: "dataurl", wasm: "dataurl", bin: "dataurl",
};
const jsLike = /\.[cm]?[jt]sx?$/i;

function cleanPath(path: string) {
  const parts: string[] = [];
  for (const part of path.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop(); else parts.push(part);
  }
  return parts.join("/");
}

/** Resolve the same initial entry used by the browser compiler, including HTML references. */
export function selectStudioEntry(project: SandboxProject, explicitEntry?: string) {
  const entries = project.files.filter(file => !file.content.startsWith("data:") && jsLike.test(file.name)
    && Boolean(loaders[file.name.split(".").at(-1)?.toLowerCase() ?? ""]));
  const previewPage = project.files.find(file => file.name === project.previewDocument && file.lang === "html")
    ?? project.files.find(file => file.name === "index.html" && file.lang === "html")
    ?? project.files.find(file => file.name === "public/index.html" && file.lang === "html");
  const htmlEntry = project.files
    .filter(file => /\.html?$/i.test(file.name) && !file.content.startsWith("data:") && (!previewPage || file.name === previewPage.name))
    .flatMap(file => [...file.content.matchAll(/<script\b([^>]*)>/gi)]
      .flatMap(match => { const src = scriptAttribute(match[1]!, "src"); return src ? [{ html: file.name, src }] : []; }))
    .find(({ src }) => !/^(?:[a-z]+:|\/\/)/i.test(src));
  let declared = "";
  if (htmlEntry) {
    try { declared = cleanPath(new URL(htmlEntry.src, "https://project.invalid/" + cleanPath(htmlEntry.html)).pathname.slice(1)); }
    catch { /* Invalid document references are reported by the compiler. */ }
  }
  return entries.find(file => explicitEntry && cleanPath(file.name) === cleanPath(explicitEntry))
    ?? entries.find(file => cleanPath(file.name) === declared)
    ?? entries.find(file => cleanPath(file.name) === cleanPath(project.entryFile ?? ""))
    ?? entries.find(file => ["index.tsx", "index.ts", "index.jsx", "index.js"].includes(cleanPath(file.name)))
    ?? ["src/main.tsx", "src/main.ts", "src/main.jsx", "src/main.js", "src/index.tsx", "src/index.ts", "src/index.jsx", "src/index.js", "main.tsx", "main.ts", "main.jsx", "main.js"]
      .map(path => entries.find(file => cleanPath(file.name) === path)).find(Boolean)
    ?? entries[0];
}

function packageName(specifier: string) {
  if (specifier.startsWith("@")) {
    const [scope, packagePart = ""] = specifier.split("/");
    return `${scope}/${packagePart.split("@")[0]}`;
  }
  return specifier.split("/")[0].split("@")[0];
}

function packagesFromProject(project: SandboxProject) {
  const report = inspectStudioDependencies(project);
  // Unsupported declarations matter when imported. Build-only packages in a
  // monorepo often use workspace protocols and need not enter the browser.
  const errors = report.errors.filter(error => !error.startsWith("Peer dependency ") && !error.startsWith("Unsupported browser dependency: "));
  if (errors.length) throw new Error(errors.join(" "));
  return report.packages.filter(pkg => pkg.resolution === "cdn").map(({ name, requested }) => {
    const locked = project.browserPackageLock?.[name];
    return name + (locked?.requested === requested ? "@" + locked.version : requested === "latest" ? "" : "@" + requested);
  });
}

/**
 * Bundle one browser entry and its project-local dependency graph with esbuild WASM.
 * Third-party packages remain external and are resolved by the existing esm.sh import map;
 * this is browser CDN resolution, not npm installation or Node process execution.
 */
const buildCache = new Map<string, Promise<StudioCompiledProject>>();
type GraphCacheEntry = { shape: string; inputs: Map<string, string>; compiled: StudioCompiledProject; entryId: string };
const graphCache = new Map<string, GraphCacheEntry>();

// Only plain module graphs have complete input tracking. Framework preprocessors
// can read additional files outside esbuild's metafile.
function graphShape(project: SandboxProject, entry?: string) {
  const { preparationTrace: _trace, authoredSourceId: _sourceId, ...stable } = project;
  return JSON.stringify([entry, { ...stable, files: project.files.map(({ id, name, lang }) => ({ id, name, lang })) }]);
}

function graphInputs(project: SandboxProject, compiled: StudioCompiledProject): Map<string, string> | null {
  if (!compiled.buildGraph || project.files.some(file => /\.(?:vue|svelte|scss|sass)$/i.test(file.name))) return null;
  const paths = new Set(compiled.buildGraph.inputs.map(input => input.path
    .replace(/^lycium-project:/, "").replace(/^lycium-asset-query:/, "").replace(/\?(?:url|raw)$/, "").replace(/^\//, "")));
  // Configuration, HTML entry selection and CSS are also consumed outside the graph.
  return new Map(project.files.filter(file => paths.has(cleanPath(file.name)) || file.content.startsWith("data:") || /\.(?:html?|css|json)$/i.test(file.name)).map(file => [file.name, file.content]));
}

function refreshGraphResult(project: SandboxProject, cached: GraphCacheEntry): StudioCompiledProject {
  const result = structuredClone(cached.compiled);
  // Keep non-compiled files current even when the compiled bundle is reused.
  const original = new Map(project.files.map(file => [file.id, file]));
  result.files = result.files.map(file => file.id === cached.entryId || file.id === "compiled-css" || file.lang === "css" ? file : structuredClone(original.get(file.id) ?? file));
  return { ...structuredClone(project), ...result, files: result.files };
}

async function recordCachedBuild(project: SandboxProject, compiled: StudioCompiledProject, cacheHit: "exact" | "dependency-graph", started: number): Promise<StudioCompiledProject> {
  if (!compiled.buildManifest) return compiled;
  const { preparationTrace: _trace, authoredSourceId, ...stable } = project;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(stable)));
  const sourceId = authoredSourceId ?? Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return { ...compiled, buildManifest: {
    ...compiled.buildManifest,
    buildId: crypto.randomUUID(), sourceId, elapsedMs: performance.now() - started,
    executed: (project.preparationTrace ?? []).map(trace => ({ processor: trace.processor, order: trace.order, durationMs: trace.durationMs, trace })),
    cacheHit, reusedFromBuildId: compiled.buildManifest.buildId,
  } };
}

/** Reuse identical browser builds only. Failed builds are never cached. */
export function compileSandboxProject(project: SandboxProject, explicitEntry?: string, signal?: AbortSignal): Promise<StudioCompiledProject> {
  const requestedAt = performance.now();
  if (signal) {
    signal.throwIfAborted();
    // A cancellable build owns its context; it must not cancel another caller's cached build.
    return compileProjectUncached(structuredClone(project), explicitEntry, signal);
  }
  const graphKey = JSON.stringify([project.id, explicitEntry]);
  const shape = graphShape(project, explicitEntry);
  const graph = graphCache.get(graphKey);
  if (graph?.shape === shape && [...graph.inputs].every(([name, content]) => project.files.find(file => file.name === name)?.content === content)) {
    return recordCachedBuild(project, refreshGraphResult(project, graph), "dependency-graph", requestedAt);
  }
  // Include all compiler inputs, including binary content and resolved versions.
  const { preparationTrace: _trace, authoredSourceId: _sourceId, ...stable } = project;
  const key = JSON.stringify([stable, explicitEntry]);
  const cached = buildCache.get(key);
  if (cached) {
    buildCache.delete(key);
    buildCache.set(key, cached);
    return cached.then(result => recordCachedBuild(project, structuredClone(result), "exact", requestedAt));
  }
  const pending = compileProjectUncached(structuredClone(project), explicitEntry);
  void pending.then(compiled => {
    const inputs = graphInputs(project, compiled);
    const entryId = project.files.find(file => file.name === compiled.entryFile)?.id;
    if (!inputs || !entryId || !inputs.has(project.files.find(file => file.id === entryId)!.name)) return;
    graphCache.set(graphKey, { shape, inputs, compiled: structuredClone(compiled), entryId });
    while (graphCache.size > 2) graphCache.delete(graphCache.keys().next().value!);
  }).catch(() => undefined);
  buildCache.set(key, pending);
  while (buildCache.size > 2) buildCache.delete(buildCache.keys().next().value!);
  void pending.catch(() => { if (buildCache.get(key) === pending) buildCache.delete(key); });
  return pending.then(result => structuredClone(result));
}

async function compileProjectUncached(project: SandboxProject, explicitEntry?: string, signal?: AbortSignal): Promise<StudioCompiledProject> {
  const started = performance.now();
  const sourceId = project.authoredSourceId ?? await studioProjectRevisionId(project);
  signal?.throwIfAborted();
  const sourceFiles = project.files.filter((file) => {
    const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
    return Boolean(assetLoader[extension] || file.content.startsWith("data:") || extension === "csv" || (!file.content.startsWith("data:") && (loaders[extension] || ["vue", "svelte", "scss", "sass"].includes(extension))));
  });
  const entries = sourceFiles.filter((file) => jsLike.test(file.name));
  const config = studioBuildConfig(project);
  const previewPage = project.files.find(file => file.name === project.previewDocument && file.lang === "html")
    ?? project.files.find(file => file.name === "index.html" && file.lang === "html")
    ?? project.files.find(file => file.name === "public/index.html" && file.lang === "html");
  const implicitClassicEntry = previewPage && project.files.filter(file => file.lang === "html").length === 1
    ? entries.find(file => file.name === (project.entryFile ?? "script.js")) : undefined;
  const conventionalAppEntry = previewPage?.name === "public/index.html" &&
    entries.some(file => /^src\/main\.[cm]?[jt]sx?$/i.test(cleanPath(file.name)));
  const hasLocalScript = previewPage && [...previewPage.content.matchAll(/<script\b([^>]*)>/gi)]
    .some(match => { const src = scriptAttribute(match[1]!, "src"); return src && !/^(?:[a-z]+:|\/\/)/i.test(src); });
  const hasInlineModule = previewPage && /<script\b(?=[^>]*\btype\s*=\s*["']module["'])(?![^>]*\bsrc\s*=)[^>]*>/i.test(previewPage.content);
  if (!explicitEntry && (project.previewDocument || !project.playground) && previewPage && !implicitClassicEntry && !conventionalAppEntry && !hasLocalScript && !hasInlineModule) {
    return completeDocumentBuild(project, started, { entryFile: undefined, files: project.files.filter(file => !jsLike.test(file.name)) });
  }
  const jsxMode = config.compilerOptions.jsx;
  if (jsxMode !== undefined && !["react", "react-jsx", "react-jsxdev"].includes(String(jsxMode).toLowerCase())) {
    throw new Error("Browser previews support jsx react, react-jsx or react-jsxdev; this mode requires an additional transform.");
  }
  if (explicitEntry && !entries.some(file => cleanPath(file.name) === cleanPath(explicitEntry))) throw new Error("Unknown JavaScript or TypeScript entry: " + explicitEntry);
  const page = previewPage ?? project.files.find(file => file.lang === "html" && file.name === "index.html");
  if (!explicitEntry && page && canInlineClassicDocument(page.content, page.name, project.files)) {
    return completeDocumentBuild(project, started, { entryFile: undefined, classicDocumentScripts: true });
  }
  const inlineModules = !explicitEntry && page ? [...page.content.matchAll(/<script\b(?=[^>]*\btype\s*=\s*["']module["'])(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi)] : [];
  const scripts = !explicitEntry && page ? [...page.content.matchAll(/<script\b([^>]*)>/gi)]
    .flatMap(match => { const src = scriptAttribute(match[1]!, "src"); return src ? [src] : []; }).filter(src => !/^(?:[a-z]+:|\/\/)/i.test(src))
    .map(src => cleanPath(decodeURIComponent(new URL(src, "https://project.invalid/" + cleanPath(page.name)).pathname.slice(1)))) : [];
  for (const script of scripts) {
    if (!entries.some(file => cleanPath(file.name) === script)) throw new Error("HTML script not found or unsupported: " + script);
  }
  if (!entries.length && !inlineModules.length) return completeDocumentBuild(project, started);
  let entry = selectStudioEntry(project, explicitEntry);
  const filesByPath = new Map(sourceFiles.map((file) => [cleanPath(file.name), file]));
  if (!explicitEntry && page) {
    if (scripts.length > 1 || inlineModules.length) {
      for (const script of scripts) {
        if (!filesByPath.has(script) || !jsLike.test(script)) throw new Error("HTML script not found or unsupported: " + script);
      }
      const name = "__lycium_document_entry__.js";
      if (filesByPath.has(name)) throw new Error("Reserved document entry already exists.");
      let index = 0;
      const imports: string[] = [];
      const inlineDocumentSources: NonNullable<SandboxProject["inlineDocumentSources"]> = {};
      const directory = cleanPath(page.name).split("/").slice(0, -1).join("/");
      let externalIndex = 0;
      for (const token of page.content.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)) {
        const opening = token[0].split(">")[0]!;
        if (/\bsrc\s*=\s*["']/i.test(opening)) {
          const src = opening.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
          if (src && !/^(?:[a-z]+:|\/\/)/i.test(src)) imports.push(scripts[externalIndex++]!);
        } else if (/\btype\s*=\s*["']module["']/i.test(opening)) {
          const moduleIndex = index++;
          const loader = opening.match(/\bdata-runium-inline-lang\s*=\s*["'](ts|typescript|jsx|tsx)["']/i)?.[1]?.toLowerCase();
          const extension = loader === "typescript" ? "ts" : loader ?? "js";
          const path = cleanPath((directory ? directory + "/" : "") + "__lycium_inline_module_" + moduleIndex + "__." + extension);
          if (filesByPath.has(path)) throw new Error("Reserved inline module path already exists.");
          const inlineMatch = inlineModules[moduleIndex];
          if (!inlineMatch) throw new Error("Inline module source could not be read.");
          filesByPath.set(path, { id: path, name: path, lang: "js", content: inlineMatch[1]! });
          const prefix = page.content.slice(0, (token.index ?? 0) + opening.length + 1);
          const lastNewline = prefix.lastIndexOf("\n");
          inlineDocumentSources[path] = { fileName: page.name, lineOffset: (prefix.match(/\n/g) ?? []).length,
            columnOffset: prefix.length - lastNewline - 1 };
          imports.push(path);
        }
      }
      entry = { id: "__lycium_document_entry__", name, lang: "js",
        content: imports.map(script => "import " + JSON.stringify("/" + script) + ";").join("\n") };
      filesByPath.set(name, entry);
      project.inlineDocumentSources = inlineDocumentSources;
    }
  }
  const availablePackages = packagesFromProject(project);
  const declaredPackages = new Set(availablePackages.map(packageName));
  const unsupportedPackages = new Set(inspectStudioDependencies(project).packages
    .filter(pkg => pkg.resolution === "unsupported").map(pkg => pkg.name));
  const hasVueFiles = project.files.some(file => /\.vue$/i.test(file.name));
  const external = availablePackages.flatMap((pkg) => {
    const name = packageName(pkg);
    return [name, `${name}/*`];
  });
  const esbuild = await loadEsbuild();
  signal?.throwIfAborted();
  const buildStarted = performance.now();
  const importedCss = new Set<string>();
  const consumedBlocks = new Set<string>();
  const componentStyles = new Map<string, string>();
  const vueStyleModules = new Map<string, string>();
  const assetQueries = new Map<string, { file: SandboxProject["files"][number]; mode: "url" | "raw" }>();
  const cssAssetUrl = (file: SandboxProject["files"][number]) => {
    if (file.content.startsWith("data:")) return file.content;
    const extension = file.name.split(".").at(-1)?.toLowerCase();
    if (extension === "svg") return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(file.content);
    return undefined;
  };
  const options: import("esbuild-wasm").BuildOptions = {
    absWorkingDir: "/project",
    entryPoints: [`/${cleanPath(entry.name)}`],
    bundle: true,
    metafile: true,
    write: false,
    format: "esm",
    platform: "browser",
    target: typeof config.compilerOptions.target === "string" ? config.compilerOptions.target.toLowerCase() : "es2022",
    sourcemap: "inline",
    sourcesContent: true,
    outfile: "/__lycium_bundle.js",
    external,
    loader: { ".png": "dataurl", ".jpg": "dataurl", ".jpeg": "dataurl", ".gif": "dataurl", ".webp": "dataurl", ".avif": "dataurl", ".svg": "dataurl", ".woff": "dataurl", ".woff2": "dataurl", ".txt": "text" },
    jsx: String(jsxMode).toLowerCase() === "react" ? "transform" : "automatic",
    jsxDev: String(jsxMode).toLowerCase() === "react-jsxdev",
    tsconfigRaw: JSON.stringify({ compilerOptions: config.compilerOptions }),
    plugins: [{
      name: "lycium-project-filesystem",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.path.startsWith("lycium-vue-style:")) return { path: args.path, namespace: "lycium-vue-style" };
          if (args.kind === "entry-point") return { path: cleanPath(args.path), namespace: "lycium-project" };
          if (args.path === "vitest" && filesByPath.has("__lycium_vitest_shim__.js")) {
            return { path: "__lycium_vitest_shim__.js", namespace: "lycium-project" };
          }
          const query = args.path.match(/^(.+)\?(url|raw)$/);
          const specifier = query ? query[1]! : args.path;
          if (!query && !specifier.startsWith(".") && !specifier.startsWith("/")) {
            const stylesheet = studioPackageStylesheetUrl(specifier, project);
            if (stylesheet) return args.kind === "import-rule" || args.kind === "url-token"
              ? { path: stylesheet, external: true }
              : { path: stylesheet, namespace: "lycium-package-css" };
          }
          if (!args.path.startsWith(".") && !args.path.startsWith("/")) {
            const aliases = studioAliasPaths(specifier, config);
            // Vue CLI commonly maps @/ to src/ without a tsconfig paths entry.
            // Explicit project mappings take precedence over this fallback.
            if (!aliases.length && specifier.startsWith("@/") && hasVueFiles) {
              aliases.push("src/" + specifier.slice(2));
            }
            for (const alias of aliases) {
              const found = [alias, ...[...Object.keys(loaders), ...Object.keys(assetLoader), "vue", "svelte", "scss", "sass"].map(ext => alias + "." + ext), alias + "/index.ts", alias + "/index.js"].find(path => filesByPath.has(path));
              if (found) {
                if (args.kind === "url-token") {
                  const url = cssAssetUrl(filesByPath.get(found)!);
                  if (url) return { path: url, external: true };
                }
                if (query) {
                  const key = found + "?" + query[2];
                  assetQueries.set(key, { file: filesByPath.get(found)!, mode: query[2] as "url" | "raw" });
                  return { path: key, namespace: "lycium-asset-query" };
                }
                return { path: found, namespace: "lycium-project" };
              }
            }
            if (/^https:\/\//i.test(args.path) || declaredPackages.has(packageName(args.path))) return { path: studioCdnUrl(args.path, project) ?? args.path, external: true };
            if (unsupportedPackages.has(packageName(args.path))) return { errors: [{ text: `Unsupported browser dependency '${args.path}' imported by '${args.importer || entry.name}'. Local workspace and file packages need a browser-compatible source mapping.` }] };
            return { errors: [{ text: `Undeclared browser dependency '${args.path}' imported by '${args.importer || entry.name}'. Add it to package.json or the project packages list.` }] };
          }
          const base = specifier.startsWith("/")
            ? cleanPath(specifier)
            : cleanPath(`${args.importer ? args.importer.split("/").slice(0, -1).join("/") : ""}/${specifier}`);
          const candidates = [base, ...[...Object.keys(loaders), "vue", "svelte", "scss", "sass"].map((extension) => `${base}.${extension}`), ...Object.keys(assetLoader).map((extension) => `${base}.${extension}`), ...["index.tsx", "index.ts", "index.jsx", "index.js", "index.mjs", "index.mts", "index.cts", "index.css", "index.json"].map((name) => `${base}/${name}`)];
          const found = candidates.find((candidate) => filesByPath.has(candidate));
          if (found && args.kind === "url-token") {
            const url = cssAssetUrl(filesByPath.get(found)!);
            if (url) return { path: url, external: true };
          }
          if (found && query) {
            const key = found + "?" + query[2];
            assetQueries.set(key, { file: filesByPath.get(found)!, mode: query[2] as "url" | "raw" });
            return { path: key, namespace: "lycium-asset-query" };
          }
          return found ? { path: found, namespace: "lycium-project" } : { errors: [{ text: `Cannot resolve '${args.path}' imported by '${args.importer || entry.name}'. Check the path and file extension.` }] };
        });
        build.onLoad({ filter: /.*/, namespace: "lycium-package-css" }, args => ({
          contents: `const href = ${JSON.stringify(args.path)};
if (typeof document !== "undefined" && !Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link => link.getAttribute("href") === href)) {
  const link = document.createElement("link"); link.rel = "stylesheet"; link.href = href; document.head.appendChild(link);
}
export default href;`, loader: "js"
        }));
        build.onLoad({ filter: /.*/, namespace: "lycium-asset-query" }, args => {
          const asset = assetQueries.get(args.path);
          if (!asset) return { errors: [{ text: "Unknown asset query." }] };
          const { file, mode } = asset;
          if (mode === "raw") {
            try {
              const value = file.content.startsWith("data:")
                ? new TextDecoder().decode(Uint8Array.from(atob(file.content.split(",")[1] ?? ""), char => char.charCodeAt(0)))
                : file.content;
              return { contents: "export default " + JSON.stringify(value), loader: "js" };
            } catch { return { errors: [{ text: "Invalid raw asset: " + file.name }] }; }
          }
          if (file.content.startsWith("data:")) return { contents: "export default " + JSON.stringify(file.content), loader: "js" };
          const extension = file.name.split(".").at(-1)?.toLowerCase();
          const mime = extension === "svg" ? "image/svg+xml" : extension === "json" ? "application/json" : "text/plain";
          return { contents: "export default " + JSON.stringify("data:" + mime + ";charset=utf-8," + encodeURIComponent(file.content)), loader: "js" };
        });
        build.onLoad({ filter: /.*/, namespace: "lycium-vue-style" }, args => {
          const css = vueStyleModules.get(args.path);
          return css === undefined ? { errors: [{ text: "Unknown Vue style module." }] } : { contents: css, loader: "local-css" };
        });
        build.onLoad({ filter: /.*/, namespace: "lycium-project" }, async (args) => {
          const file = filesByPath.get(cleanPath(args.path));
          if (!file) return { errors: [{ text: `Project file not found: ${args.path}` }] };
          const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
          if (extension === "scss" || extension === "sass") {
            try {
              const { compileStudioSass } = await import("../../runtime/codeStudioSass");
              const css = await compileStudioSass(file.content, file.name, project.files);
              importedCss.add(cleanPath(file.name));
              return { contents: css, loader: "css" };
            } catch (error) { return { errors: [{ text: error instanceof Error ? error.message : String(error) }] }; }
          }
          if (extension === "vue") {
            try {
              const result = await (await import("../../runtime/codeStudioVue")).compileVueComponent(file.content, file.name, (src) => {
                if (!src.startsWith("./") && !src.startsWith("../")) return undefined;
                const url = new URL(src, "https://project.invalid/" + cleanPath(file.name));
                const path = decodeURIComponent(url.pathname.slice(1));
                const block = project.files.find(item => cleanPath(item.name) === path && !item.content.startsWith("data:"));
                if (block) consumedBlocks.add(path);
                if (block && /\.css$/i.test(path)) importedCss.add(path);
                return block?.content;
              }, project.files);
              componentStyles.set(file.name, result.styles);
              result.modules.forEach(module => vueStyleModules.set(module.specifier, module.css));
              return { contents: result.code, loader: result.loader };
            } catch (error) { return { errors: [{ text: error instanceof Error ? error.message : String(error) }] }; }
          }
          if (extension === "svelte") {
            try {
              const result = await (await import("../../runtime/codeStudioSvelte")).compileSvelteComponent(file.content, file.name);
              return { contents: result.code, loader: "js" };
            } catch (error) { return { errors: [{ text: error instanceof Error ? error.message : String(error) }] }; }
          }
          if (extension === "css") importedCss.add(cleanPath(file.name));
          if (extension === "csv") {
            try {
              const text = file.content.startsWith("data:") ? new TextDecoder().decode(Uint8Array.from(atob(file.content.split(",")[1] ?? ""), char => char.charCodeAt(0))) : file.content;
              const [headers = [], ...rows] = parseCsv(text);
              if (new Set(headers).size !== headers.length || rows.some(row => row.length !== headers.length)) throw new Error("CSV rows must match unique column headers.");
              return { contents: JSON.stringify(rows.map(row => Object.fromEntries(headers.map((header, index) => [header, row[index]])))), loader: "json" };
            } catch (error) { return { errors: [{ text: "Invalid CSV in " + file.name + ": " + String(error) }] }; }
          }
          let contents: string | Uint8Array = file.content;
          if (file.content.startsWith("data:")) {
            const match = file.content.match(/^data:[^,]*;base64,([A-Za-z0-9+/=]*)$/);
            if (!match) return { errors: [{ text: `Invalid binary asset: ${file.name}` }] };
            try { contents = Uint8Array.from(atob(match[1]), char => char.charCodeAt(0)); }
            catch { return { errors: [{ text: `Invalid binary asset: ${file.name}` }] }; }
          }
          if (typeof contents === "string" && /\.[cm]?[jt]sx?$/i.test(file.name)) {
            try { contents = resolveStudioModuleAssets(contents, file.name, project.files); }
            catch (error) { return { errors: [{ text: error instanceof Error ? error.message : String(error) }] }; }
          }
          const loader = file.content.startsWith("data:") && !["csv", "json"].includes(extension) ? "dataurl" : /\.module\.css$/i.test(file.name) ? "local-css" : loaders[extension] ?? assetLoader[extension] ?? "file";
          return { contents, loader: loader as import("esbuild-wasm").Loader, resolveDir: cleanPath(file.name).split("/").slice(0, -1).join("/") };
        });
      },
    }],
  };
  let result: import("esbuild-wasm").BuildResult;
  if (signal) {
    const context = await esbuild.context(options);
    const abort = () => { void context.cancel().catch(() => undefined); };
    signal.addEventListener("abort", abort, { once: true });
    try {
      signal.throwIfAborted();
      result = await context.rebuild();
      signal.throwIfAborted();
    } finally {
      signal.removeEventListener("abort", abort);
      await context.dispose();
    }
  } else result = await esbuild.build(options);
  const js = result.outputFiles?.find((file) => file.path.endsWith(".js"));
  const css = result.outputFiles?.find((file) => file.path.endsWith(".css"));
  if (!js) throw new Error("The browser compiler did not produce a JavaScript entry bundle.");
  const sourceMapBase64 = js.text.match(/\/\/# sourceMappingURL=data:application\/json(?:;charset=utf-8)?;base64,([A-Za-z0-9+/=]+)/)?.[1];
  const jsFile = { ...entry, content: js.text };
  const existingCss = project.files.filter((file) => file.lang === "css" && !/\.(?:scss|sass)$/i.test(file.name) && !file.content.startsWith("data:") && !importedCss.has(cleanPath(file.name)));
  const cssContent = [existingCss.map((file) => file.content).join("\n"), css?.text ?? "", ...componentStyles.values()].filter(Boolean).join("\n");
  const otherFiles = project.files.filter((file) => file.id !== entry.id && !consumedBlocks.has(cleanPath(file.name)) && !jsLike.test(file.name) && !/\.(?:scss|sass)$/i.test(file.name) && (file.lang !== "css" || file.content.startsWith("data:")));
  const files = [...otherFiles];
  if (cssContent) {
    const cssEntry = existingCss[0] ?? { id: "compiled-css", name: "styles.css", lang: "css" as const, content: "" };
    files.push({ ...cssEntry, content: cssContent });
  }
  files.push({ ...jsFile, lang: "js" });
  const buildGraph: StudioBuildGraph = {
    inputs: Object.entries(result.metafile?.inputs ?? {}).map(([path, input]) => ({ path, bytes: input.bytes,
      imports: input.imports.map(item => ({ path: item.path, external: Boolean(item.external), kind: item.kind })) })),
    outputs: Object.entries(result.metafile?.outputs ?? {}).map(([path, output]) => ({ path, bytes: output.bytes })),
  };
  const plan = createBuildPlan(project);
  const vfs = new VirtualBuildFs(project);
  for (const file of files) {
    if (file.content.startsWith("data:")) continue;
    if (file.lang === "html" || file.lang === "css" || file.lang === "js") {
      vfs.writeArtifact({ path: file.name, kind: file.lang, content: file.content, processors: ["proc/esbuild"] });
    }
  }
  const buildManifest: StudioBuildManifest = {
    buildId: crypto.randomUUID(), sourceId, createdAt: new Date().toISOString(), status: "complete", elapsedMs: performance.now() - started,
    executed: [...(project.preparationTrace ?? []).map(trace => ({ processor: trace.processor, order: trace.order, durationMs: trace.durationMs, trace })),
      { processor: "esbuild", order: (project.preparationTrace?.length ?? 0) + 1, durationMs: performance.now() - buildStarted }],
    sources: vfs.listSources(),
    artifacts: await Promise.all(vfs.listArtifacts().map(async ({ path, kind, bytes, content }) => ({ path, kind, bytes, sha256: await studioSha256Hex(new TextEncoder().encode(content)) }))),
    plan: plan.nodes,
    diagnostics: plan.diagnostics,
  };
  return { ...project, ...(explicitEntry ? { previewDocument: undefined } : previewPage ? { previewDocument: previewPage.name } : {}), compiledDocumentModules: inlineModules.length > 0, packages: availablePackages, entryFile: entry.name, files, sourceMapBase64, buildGraph, buildManifest };
}

export function mapCompiledSourceLocation(
  sourceMapBase64: string | undefined,
  line: number,
  column = 1,
  inlineSources: SandboxProject["inlineDocumentSources"] = undefined,
) {
  if (!sourceMapBase64 || line < 1) return null;
  try {
    const bytes = Uint8Array.from(atob(sourceMapBase64), char => char.charCodeAt(0));
    const consumer = new SourceMapConsumer(JSON.parse(new TextDecoder().decode(bytes)) as RawSourceMap);
    const original = consumer.originalPositionFor({ line, column: Math.max(0, column - 1) });
    if (!original.source || original.line === null || original.column === null) return null;
    const fileName = original.source
      .replace(/^lycium-project:/, "")
      .replace(/^.*\/project\//, "")
      .replace(/^\/?project\//, "")
      .replace(/^(?:\.\.\/)+/, "")
      .replace(/^\.\//, "");
    const inline = Object.entries(inlineSources ?? {}).find(([path]) => fileName === path || fileName.endsWith("/" + path) || fileName.endsWith(path))?.[1];
    if (inline) return { fileName: inline.fileName, line: original.line + inline.lineOffset,
      column: original.column + 1 + (original.line === 1 ? inline.columnOffset : 0) };
    return { fileName, line: original.line, column: original.column + 1 };
  } catch {
    return null;
  }
}
import { canInlineClassicDocument, scriptAttribute } from "./classicDocumentScripts";
