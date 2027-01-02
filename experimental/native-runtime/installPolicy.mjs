import { lstat } from "node:fs/promises";
import path from "node:path";
import { load, JSON_SCHEMA } from "js-yaml";

// The experiment supports registry packages only. Project configuration can
// change package-manager behavior even when lifecycle scripts are disabled.
export async function validatePackageInputs(root, files, manager) {
  for (const name of [".npmrc", ".pnpmfile.cjs", ".npm-extension.cjs", ".npm-extension.mjs"]) {
    if (await lstat(path.join(root, name)).catch(e => { if (e.code === "ENOENT") return null; throw e; }))
      throw new Error("Unsupported package-manager configuration: " + name);
  }
  if (manager === "pnpm" && files.has("pnpm-workspace.yaml")) return validatePnpmWorkspace(root, files);
  const pkg = JSON.parse(files.get("package.json").bytes.toString());
  for (const key of ["pnpm", "overrides", "resolutions", "workspaces", "bundledDependencies", "bundleDependencies", "devEngines"]) {
    if (key in pkg) throw new Error("Unsupported package configuration: " + key);
  }
  if (pkg.packageManager && !new RegExp("^" + manager + "@\\d+\\.\\d+\\.\\d+(?:[-+][a-zA-Z0-9.-]+)?$").test(pkg.packageManager))
    throw new Error("The package manager declaration must match the lockfile.");
  for (const group of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
    for (const [name, spec] of Object.entries(pkg[group] ?? {})) {
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || typeof spec !== "string" ||
          !/^[a-z0-9~^*xX.<>|= +_-]+$/i.test(spec))
        throw new Error("Only registry version dependencies are supported: " + name);
    }
  }
  if (manager === "pnpm") {
    const lock = files.get("pnpm-lock.yaml").bytes.toString();
    if (/(?:^|[\s'"(])(?:file|link|workspace|git|https?|ssh|github|patch):|git@|(?:^|[\s{,])(?:tarball|directory|repo|patchedDependencies)\s*:/i.test(lock))
      throw new Error("Only registry lockfile entries are supported.");
  } else {
    const lock = JSON.parse(files.get("package-lock.json").bytes.toString());
    for (const entry of Object.values(lock.packages ?? {})) {
      if (entry.link || (entry.resolved && !/^https:\/\/registry\.npmjs\.org\//i.test(entry.resolved)))
        throw new Error("Only npm registry lockfile entries are supported.");
    }
    if (!lock.packages) throw new Error("A modern npm lockfile is required.");
  }
}

// Accept a deliberately small workspace grammar. Every local link must resolve
// to a discovered package in this checkout, and every importer must agree.
async function validatePnpmWorkspace(root, files) {
  const parse = name => {
    const file = files.get(name);
    if (!file || file.bytes.length > 4 * 1024 * 1024) throw new Error("Missing or oversized workspace input: " + name);
    return load(file.bytes.toString(), { schema: JSON_SCHEMA });
  };
  const config = parse("pnpm-workspace.yaml");
  if (!config || !Array.isArray(config.packages) || Object.keys(config).some(k => !["packages", "allowBuilds"].includes(k)))
    throw new Error("Unsupported pnpm workspace configuration.");
  const patterns = config.packages;
  if (patterns.length > 100 || patterns.some(p => typeof p !== "string" || !/^(?:\.|[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*(?:\/\*)?)$/.test(p)))
    throw new Error("Unsupported workspace package pattern.");
  const matches = dir => dir === "." || patterns.some(p => p.endsWith("/*")
    ? dir.startsWith(p.slice(0, -1)) && !dir.slice(p.length - 1).includes("/")
    : p === dir);
  const lock = parse("pnpm-lock.yaml");
  if (!lock?.importers || typeof lock.importers !== "object") throw new Error("Workspace lockfile importers required.");
  const packages = new Map();
  for (const name of files.keys()) {
    if (/(^|\/)\.npmrc$|(^|\/)\.pnpmfile\.cjs$|(^|\/)\.npm-extension\.[cm]js$/.test(name))
      throw new Error("Unsupported package-manager configuration: " + name);
    if (name !== "package.json" && !name.endsWith("/package.json")) continue;
    const dir = name === "package.json" ? "." : name.slice(0, -13);
    if (!matches(dir)) continue;
    const pkg = JSON.parse(files.get(name).bytes.toString());
    if (pkg.pnpm && (dir !== "." || Object.keys(pkg.pnpm).some(k => k !== "overrides") ||
        Object.entries(pkg.pnpm.overrides ?? {}).some(([key, value]) => !/^[a-zA-Z0-9@/._<>=~^* -]+$/.test(key) || typeof value !== "string" || !/^[0-9~^*xX.<>|= +_-]+$/.test(value))))
      throw new Error("Unsupported pnpm configuration: " + dir);
    if (["overrides", "resolutions", "workspaces", "bundledDependencies", "bundleDependencies", "devEngines"].some(k => k in pkg))
      throw new Error("Unsupported package configuration: " + dir);
    if (pkg.packageManager && !/^pnpm@\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(pkg.packageManager))
      throw new Error("Package manager declaration must match pnpm.");
    packages.set(dir, pkg);
  }
  if (!packages.has(".") || Object.keys(lock.importers).some(dir => !packages.has(dir)))
    throw new Error("Workspace lockfile contains an unknown importer.");
  if (JSON.stringify(Object.entries(packages.get(".").pnpm?.overrides ?? {}).sort()) !==
      JSON.stringify(Object.entries(lock.overrides ?? {}).sort())) throw new Error("Workspace overrides do not match lockfile.");
  for (const [dir, pkg] of packages) {
    const importer = lock.importers[dir];
    if (!importer) throw new Error("Missing workspace lockfile importer: " + dir);
    for (const group of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
      for (const [name, spec] of Object.entries(pkg[group] ?? {})) {
        if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(name) || typeof spec !== "string") throw new Error("Invalid dependency.");
        const entry = importer[group]?.[name];
        if (group === "peerDependencies" && !entry) continue;
        const overridden = Object.keys(lock.overrides ?? {}).some(key => key === name || key.startsWith(name + "@"));
        if (!entry || (entry.specifier !== spec && !overridden)) throw new Error("Workspace lockfile is out of date: " + name);
        if (spec.startsWith("workspace:")) {
          if (!/^workspace:(?:\*|\^|~)$/.test(spec) || typeof entry.version !== "string" || !entry.version.startsWith("link:"))
            throw new Error("Unsupported workspace dependency: " + name);
          const target = path.posix.normalize(path.posix.join(dir, entry.version.slice(5)));
          if (!packages.has(target) || packages.get(target).name !== name) throw new Error("Workspace link leaves the declared packages: " + name);
        } else if (!/^[a-z0-9~^*xX.<>|= +_-]+$/i.test(spec) || typeof entry.version !== "string" || /(?:link|file|git|https?|ssh|patch):|^\//i.test(entry.version))
          throw new Error("Only registry and declared workspace dependencies are supported: " + name);
      }
    }
  }
  // Registry package resolutions may contain integrity metadata only.
  for (const pkg of Object.values(lock.packages ?? {})) {
    if (!pkg.resolution || Object.keys(pkg.resolution).some(k => k !== "integrity"))
      throw new Error("Unsupported workspace package resolution.");
  }
}
