import fs from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import ts from "typescript";

const root = process.cwd();
const read = file => fs.readFileSync(file, "utf8");
const json = file => JSON.parse(read(file));
const walk = dir => fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : [file];
}) : [];
const files = ["src", "api", "mcp"].flatMap(walk).filter(file => /\.(?:[cm]?[jt]sx?)$/.test(file) && !file.includes("node_modules"));
const known = new Set(files);
const imports = new Map();
const graph = new Map();
function resolveLocal(file, spec) {
  if (!spec.startsWith(".")) return undefined;
  const base = path.normalize(path.join(path.dirname(file), spec));
  return [base, ...[".ts", ".tsx", ".js", ".mjs", "/index.ts", "/index.tsx", "/index.js"].map(ext => base + ext),
    base.replace(/\.js$/, ".ts"), base.replace(/\.js$/, ".tsx")].find(candidate => known.has(candidate));
}
function packageName(spec) {
  if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("node:")) return undefined;
  return spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
}
for (const file of files) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  const edges = [];
  function visit(node) {
    let spec;
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) spec = node.moduleSpecifier.text;
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) spec = node.arguments[0].text;
    if (spec) {
      const pkg = packageName(spec);
      if (pkg) { if (!imports.has(pkg)) imports.set(pkg, new Set()); imports.get(pkg).add(file); }
      if (!ts.isCallExpression(node) && !node.isTypeOnly && !node.importClause?.isTypeOnly) {
        const target = resolveLocal(file, spec);
        if (target) edges.push(target);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source); graph.set(file, edges);
}
// Strongly connected components of static runtime imports.
let counter = 0;
const indices = new Map(), low = new Map(), stack = [], active = new Set(), cycles = [];
function connect(file) {
  indices.set(file, counter); low.set(file, counter++); stack.push(file); active.add(file);
  for (const target of graph.get(file) ?? []) {
    if (!indices.has(target)) { connect(target); low.set(file, Math.min(low.get(file), low.get(target))); }
    else if (active.has(target)) low.set(file, Math.min(low.get(file), indices.get(target)));
  }
  if (low.get(file) === indices.get(file)) {
    const group = []; let target;
    do { target = stack.pop(); active.delete(target); group.push(target); } while (target !== file);
    if (group.length > 1 || graph.get(file)?.includes(file)) cycles.push(group.sort());
  }
}
for (const file of files) if (!indices.has(file)) connect(file);
const startupSources = new Set();
function visitSource(file) {
  if (!file || startupSources.has(file)) return;
  startupSources.add(file);
  for (const target of graph.get(file) ?? []) visitSource(target);
}
visitSource("src/main.tsx");
const domains = [
  [/^@codemirror|^@lezer|^@emmetio/, "Editor infrastructure"],
  [/^@xterm/, "Terminal"], [/^@types\/|^@playwright\/|^@axe-core\//, "Testing and types"],
  [/^@modelcontextprotocol/, "MCP"], [/^@ai-sdk|^ai$|^@huggingface/, "AI and inference"],
  [/^@isomorphic-git|^isomorphic-git/, "Git and filesystem"],
  [/^react|^react-dom|^dockview/, "Application framework and UI"],
  [/^lucide/, "UI icons"], [/^@vitejs|^vite$|^typescript$|^esbuild/, "Build infrastructure"],
  [/python|ruff|babel|compiler|sass|less|stylus|postcss|mjml|nunjucks|coffeescript/, "Language and compilation"],
  [/prettier|eslint/, "Formatting and linting"], [/vitest/, "Testing"],
];
function domain(name) { return domains.find(([pattern]) => pattern.test(name))?.[1] ?? "Runtime and utilities"; }
const manifest = json("package.json");
const dependencies = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies }).map(([name, requested]) => {
  let installed = {};
  try { installed = json(path.join("node_modules", name, "package.json")); } catch {}
  return { name, requested, installed: installed.version ?? null, license: installed.license ?? null,
    scope: name in (manifest.dependencies ?? {}) ? "production" : "development",
    domain: domain(name), referencedByStartupSource: [...(imports.get(name) ?? [])].some(file => startupSources.has(file)),
    maintenanceStatus: "Requires upstream review", bundleContribution: "See production bundle analysis",
    importers: [...(imports.get(name) ?? [])].sort() };
}).sort((a, b) => a.name.localeCompare(b.name));
const sizes = files.map(file => ({ file, lines: read(file).split("\n").length, bytes: fs.statSync(file).size }));
const directories = {};
for (const item of sizes) {
  const dir = path.dirname(item.file);
  directories[dir] ??= { files: 0, lines: 0 };
  directories[dir].files++; directories[dir].lines += item.lines;
}
const dist = process.env.RUNIUM_DIST_DIR ?? "dist";
const bundles = walk(dist).filter(file => /\.(?:js|wasm)$/.test(file)).map(file => {
  const data = fs.readFileSync(file);
  return { file: path.relative(root, file), bytes: data.length, gzip: gzipSync(data).length };
}).sort((a, b) => b.bytes - a.bytes);
// Follow static imports from the HTML module entry to distinguish startup from lazy chunks.
const initial = new Set();
function visitBundle(file) {
  file = path.resolve(file);
  if (initial.has(file) || !fs.existsSync(file)) return;
  initial.add(file);
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  for (const node of source.statements) {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      if (spec.startsWith(".")) visitBundle(path.normalize(path.join(path.dirname(file), spec)));
    }
  }
}
if (fs.existsSync(path.join(dist, "index.html"))) {
  for (const match of read(path.join(dist, "index.html")).matchAll(/<script[^>]+src=["']([^"']+\.js)["']/g)) visitBundle(path.join(dist, match[1].replace(/^\//, "")));
}
let resolution = null;
try {
  const tree = JSON.parse(execFileSync("corepack", ["pnpm", "list", "--depth", "Infinity", "--json"], { maxBuffer: 32 * 1024 * 1024, encoding: "utf8" }));
  const versions = new Map(), visited = new Set();
  function visitPackage(name, item) {
    if (!item || typeof item !== "object") return;
    if (item.version) {
      if (!versions.has(name)) versions.set(name, new Set());
      versions.get(name).add(item.version);
    }
    if (item.path && visited.has(item.path)) return;
    if (item.path) visited.add(item.path);
    for (const group of ["dependencies", "devDependencies", "optionalDependencies"])
      for (const [child, value] of Object.entries(item[group] ?? {})) visitPackage(child, value);
  }
  for (const project of tree) for (const group of ["dependencies", "devDependencies", "optionalDependencies"])
    for (const [name, item] of Object.entries(project[group] ?? {})) visitPackage(name, item);
  resolution = { uniquePackages: versions.size, uniqueResolutions: visited.size,
    duplicateVersions: [...versions].filter(([, values]) => values.size > 1)
      .map(([name, values]) => ({ name, versions: [...values].sort() })).sort((a, b) => a.name.localeCompare(b.name)) };
} catch (error) { console.error("Dependency tree unavailable:", error.message); }
const report = {
  source: { files: files.length, lines: sizes.reduce((sum, item) => sum + item.lines, 0), directories,
    largest: sizes.sort((a, b) => b.lines - a.lines).slice(0, 25), staticCycles: cycles },
  dependencies: { production: Object.keys(manifest.dependencies ?? {}).length, development: Object.keys(manifest.devDependencies ?? {}).length,
    overrides: Object.keys(manifest.pnpm?.overrides ?? {}).length, resolution, inventory: dependencies },
  bundles: { initial: bundles.filter(item => initial.has(path.resolve(root, item.file))), deferred: bundles.filter(item => !initial.has(path.resolve(root, item.file)) && item.file.endsWith(".js")),
    wasm: bundles.filter(item => item.file.endsWith(".wasm")) }
};
console.log(JSON.stringify(report, null, 2));
