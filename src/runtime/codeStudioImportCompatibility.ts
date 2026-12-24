import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type ImportCompatibility = {
  status: "browser-compatible" | "adaptations" | "native-required" | "unsupported" | "unknown";
  message: string;
  evidence: string[];
};

/** Inspect source metadata only. This never evaluates project configuration. */
export function assessStudioImport(files: SandboxProject["files"]): ImportCompatibility {
  const names = new Set(files.map(file => file.name));
  const evidence: string[] = [];
  const manifest = files.find(file => file.name === "package.json");
  let pkg: { scripts?: Record<string, unknown>; dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown> } = {};
  if (manifest) {
    try {
      const value: unknown = JSON.parse(manifest.content);
      if (!value || typeof value !== "object" || Array.isArray(value)) throw Error();
      pkg = value as typeof pkg;
      evidence.push("package.json");
    } catch {
      return { status: "unknown", message: "The package manifest is invalid JSON. Fix it to assess dependencies and scripts.", evidence: ["package.json"] };
    }
  }
  const configs = [...names].filter(name => /^(?:webpack|vite|rollup|next|nuxt|angular)\.config\.[cm]?[jt]s$|^angular\.json$/i.test(name));
  evidence.push(...configs);
  for (const lock of ["package-lock.json", "pnpm-lock.yaml", "yarn.lock"]) if (names.has(lock)) evidence.push(lock);
  if (names.has("tsconfig.json")) evidence.push("tsconfig.json");
  const scripts = Object.values(pkg.scripts ?? {}).filter((v): v is string => typeof v === "string");
  const dependencies = { ...pkg.dependencies, ...pkg.devDependencies };
  if (configs.some(name => /^webpack\.config\./i.test(name)) || scripts.some(script => /\bwebpack(?:-dev-server)?\b/i.test(script)))
    return { status: "unsupported", message: "Source files remain editable. Browser preview does not execute webpack configuration or loaders. Adapt webpack-specific imports or use your local build.", evidence };
  if (configs.some(name => /^(?:next|nuxt|angular|rollup)\./i.test(name)) || scripts.some(script => /\b(?:next|nuxt|ng)\s+(?:dev|serve|build|start)\b/i.test(script)))
    return { status: "unsupported", message: "This build configuration is not executed by browser preview. Edit the source here and use the project's supported local build for full behavior.", evidence };
  const html = files.some(file => /\.html?$/i.test(file.name));
  const server = !!dependencies.express || !!dependencies.fastify || scripts.some(script => /\bnode\s+(?:\.\/)?(?:server|api|index)\.[cm]?js\b/i.test(script));
  if (server)
    return { status: "native-required", message: "This project includes a server. Browser preview cannot run its backend. Use an authorized local environment for full-stack behavior.", evidence };
  const sourceFiles = files.filter(file => /\.[cm]?[jt]sx?$/i.test(file.name) && !file.name.endsWith(".d.ts"));
  const bareImports = sourceFiles.flatMap(file => [...file.content.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"'\s]+)["']/g)].map(match => match[1] ?? ""));
  const nodeApi = bareImports.some(name => /^(?:node:|fs(?:\/|$)|path(?:\/|$)|child_process(?:\/|$)|worker_threads(?:\/|$))/.test(name));
  if (nodeApi)
    return { status: "native-required", message: "This source imports Node.js APIs that browser preview cannot provide. Edit the files here and run the application in a trusted local Node environment.", evidence };
  if (configs.length || bareImports.some(name => !name.startsWith(".") && !name.startsWith("/") && !Object.keys(dependencies).some(dep => name === dep || name.startsWith(dep + "/"))))
    return { status: "adaptations", message: "Source files are available. Declare browser-compatible package imports and adapt any project-specific build plugins or aliases before previewing.", evidence };
  if (html)
    return { status: "browser-compatible", message: "HTML and local assets can be previewed in the browser. External services still require their own access.", evidence };
  return { status: "unknown", message: "No supported entry point was identified. Select an HTML entry or inspect the project configuration before previewing.", evidence };
}
