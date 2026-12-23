import { strFromU8 } from "fflate";
import { MAX_CODE_ARCHIVE_BYTES, MAX_SOURCE_ARCHIVE_BYTES, readCodeArchive } from "./codeStudioArchive";
import { inferLang, type SandboxProject } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, safeResourceUrl, type PlaygroundConfig } from "./playgroundPipeline";
import { parsePlaygroundManifest } from "./playgroundManifest";
import { isStudioTextFile, studioBytesToDataUrl, studioMimeType } from "../../runtime/codeStudioFileContent";

function language(name: string): "html" | "css" | "js" {
  if (/\.(html?|md|markdown|pug)$/i.test(name)) return "html";
  if (/\.(css|scss|sass|less|styl)$/i.test(name)) return "css";
  return "js";
}

/** Import local files only. No remote source is fetched during import. */
export async function importPlayground(file: File, profile: "full" | "source" = "full"): Promise<SandboxProject> {
  if (file.size > (profile === "source" ? MAX_SOURCE_ARCHIVE_BYTES : MAX_CODE_ARCHIVE_BYTES)) throw new Error("Import exceeds the 10 MiB limit.");
  const files: SandboxProject["files"] = [];
  let name = file.name.replace(/\.(zip|html?)$/i, "") || "Imported playground";
  let config: PlaygroundConfig = structuredClone(DEFAULT_PLAYGROUND_CONFIG);
  let packages: string[] = [];
  let entryFile: string | undefined;
  if (/\.zip$/i.test(file.name)) {
    const archive = await readCodeArchive(file, profile);
    if (profile === "full" && archive["playground.json"]) {
      return parsePlaygroundManifest(JSON.parse(strFromU8(archive["playground.json"])));
    }
    // Lockfile projects need their original directory structure for native tooling.
    // Importing source never installs or executes anything.
    if (profile === "full" && archive["package.json"] && (archive["pnpm-lock.yaml"] || archive["package-lock.json"])) {
      for (const [path, bytes] of Object.entries(archive)) {
        if (path.endsWith("/") || path.split("/").some(part => ["node_modules", ".git", "dist", "coverage", ".vite", ".runium-data"].includes(part.toLowerCase()))) continue;
        files.push({ id: crypto.randomUUID(), name: path, lang: inferLang(path),
          content: isStudioTextFile(path) && !/\.svg$/i.test(path) ? strFromU8(bytes) : studioBytesToDataUrl(bytes, studioMimeType(path)) });
      }
      return { id: crypto.randomUUID(), name, files, packages: [], playground: config,
        entryFile: files.find(f => /^src\/main\.[cm]?[jt]sx?$/i.test(f.name))?.name };
    }
    const names = Object.keys(archive);
    const hasSrc = profile === "full" && names.some(n => /^src\/.*\.(html?|md|markdown|pug|css|scss|sass|less|styl|[cm]?js|tsx?|jsx|coffee)$/i.test(n));
    const importedPaths = new Set<string>();
    for (const [raw, bytes] of Object.entries(archive)) {
      if (raw.endsWith("/") || raw.startsWith("/") || raw.split(/[\\/]/).some(part => part === "..")) continue;
      const path = raw.replace(/\\/g, "/");
      if (hasSrc && !path.startsWith("src/") && !path.startsWith("public/") && path !== "package.json") continue;
      const clean = hasSrc && path.startsWith("src/") ? path.slice(4) : path;
      const textFile = isStudioTextFile(clean) || /\.markdown$/i.test(clean);
      if (!textFile && !/\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|mp3|wav|ogg|mp4|webm|pdf)$/i.test(clean)) continue;
      const normalized = clean.toLowerCase();
      if (importedPaths.has(normalized)) throw new Error(`Conflicting archive path: ${clean}`);
      importedPaths.add(normalized);
      files.push({ id: crypto.randomUUID(), name: clean, lang: language(clean), content: textFile && !/\.svg$/i.test(clean) ? strFromU8(bytes) : studioBytesToDataUrl(bytes, studioMimeType(clean)) });
    }
    const cssFile = files.find(f => f.lang === "css");
    const cssExt = cssFile?.name.split(".").at(-1)?.toLowerCase();
    if (cssExt === "scss" || cssExt === "sass" || cssExt === "less") config.css = cssExt;
    if (cssExt === "styl") config.css = "stylus";
    const htmlFile = files.find(f => f.lang === "html");
    if (htmlFile && /\.(md|markdown)$/i.test(htmlFile.name)) config.html = "markdown";
    if (htmlFile && /\.pug$/i.test(htmlFile.name)) config.html = "pug";
    const jsFile = files.find(f => /\.(tsx?|jsx)$/i.test(f.name));
    if (jsFile) entryFile = jsFile.name;
    const documentFile = files.find(f => f.name === "index.html") ?? htmlFile;
    if (documentFile) {
      for (const match of documentFile.content.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
        try {
          const url = new URL(match[1]!, "https://project.invalid/" + documentFile.name);
          if (url.origin !== "https://project.invalid") continue;
          const script = files.find(f => f.name === decodeURIComponent(url.pathname.slice(1)) && /\.[cm]?[jt]sx?$/i.test(f.name));
          if (script) { entryFile = script.name; break; }
        } catch { /* Ignore malformed references; keep the default entry. */ }
      }
    }
    const coffeeFile = files.find(f => /\.coffee$/i.test(f.name));
    if (coffeeFile) config.javascript = "coffee";
    const manifest = files.find(f => f.name === "package.json");
    if (manifest) {
      const json = JSON.parse(manifest.content) as { dependencies?: Record<string, unknown> };
      packages = Object.entries(json.dependencies ?? {}).flatMap(([key, version]) => {
        if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(key) || typeof version !== "string" || !/^[\d~^*xX.<>|= +a-z-]+$/i.test(version)) return [];
        return [`${key}@${version}`];
      });
    }
  } else if (/\.html?$/i.test(file.name)) {
    files.push({ id: crypto.randomUUID(), name: "index.html", lang: "html", content: await file.text() });
  } else throw new Error("Choose an HTML file or ZIP archive.");
  if (!files.length) throw new Error("No supported source files found.");
  const html = files.find(f => f.lang === "html");
  if (html && config.html === "html" && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html.content, "text/html");
    config.title = doc.title;
    config.language = doc.documentElement.lang || "en";
    for (const element of Array.from(doc.querySelectorAll('link[rel="stylesheet"][href], script[src]'))) {
      const url = safeResourceUrl(element.getAttribute("href") ?? element.getAttribute("src") ?? "");
      if (!url) continue;
      config.resources.push({ id: crypto.randomUUID(), url, enabled: true, kind: element.tagName === "LINK" ? "css" : element.getAttribute("type") === "module" ? "module" : "script" });
      element.remove();
    }
    // Keep document attributes and local references for the preview compiler.
    html.content = "<!doctype html>\n" + doc.documentElement.outerHTML;
  }
  if (!files.some(f => f.lang === "html")) files.unshift({ id: crypto.randomUUID(), name: "index.html", lang: "html", content: "" });
  if (!files.some(f => f.lang === "css")) files.push({ id: crypto.randomUUID(), name: "styles.css", lang: "css", content: "" });
  if (!files.some(f => f.lang === "js" && /\.[cm]?[jt]sx?$/i.test(f.name))) files.push({ id: crypto.randomUUID(), name: "script.js", lang: "js", content: "" });
  return { id: crypto.randomUUID(), name, files, packages, entryFile, playground: config };
}
