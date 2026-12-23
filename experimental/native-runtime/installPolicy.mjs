import { lstat } from "node:fs/promises";
import path from "node:path";

// The experiment supports registry packages only. Project configuration can
// change package-manager behavior even when lifecycle scripts are disabled.
export async function validatePackageInputs(root, files, manager) {
  for (const name of [".npmrc", ".pnpmfile.cjs", ".npm-extension.cjs", ".npm-extension.mjs", "pnpm-workspace.yaml"]) {
    if (await lstat(path.join(root, name)).catch(e => { if (e.code === "ENOENT") return null; throw e; }))
      throw new Error("Unsupported package-manager configuration: " + name);
  }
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
