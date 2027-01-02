import { it, expect } from "vitest";
import { mkdtemp, mkdir, writeFile, rm, symlink, readFile, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { checkoutManifest, snapshotCheckout } from "./workspace.mjs";
import { validatePackageInputs } from "./installPolicy.mjs";

it("inventories a bounded checkout without importing protected files", async () => {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "runium-checkout-")));
  try {
    const source = path.join(tmp, "source"), destination = path.join(tmp, "destination");
    await mkdir(source); await mkdir(destination);
    await writeFile(path.join(source, ".env"), "secret");
    await mkdir(path.join(source, ".git"));
    for (let i = 0; i < 501; i++) await writeFile(path.join(source, "file" + i), String(i));
    const manifest = await checkoutManifest(source);
    expect(manifest.entries).toHaveLength(501);
    const snapshot = await snapshotCheckout(destination, source);
    expect(snapshot.base.size).toBe(501);
    expect(snapshot.checkout).toBe(true);
    await expect(readFile(path.join(snapshot.root, ".env"))).rejects.toThrow();
    await symlink("/tmp", path.join(source, "escape"));
    await expect(checkoutManifest(source)).rejects.toThrow("symlink");
  } finally { await rm(tmp, { recursive: true, force: true }); }
}, 30000);

it("validates workspace links against declared package locations and lock importers", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "runium-workspace-"));
  const data = {
    "pnpm-workspace.yaml": "packages:\n  - packages/*\n",
    "package.json": JSON.stringify({ name: "root", dependencies: { child: "workspace:*" } }),
    "packages/child/package.json": JSON.stringify({ name: "child" }),
    "pnpm-lock.yaml": "lockfileVersion: '9.0'\nimporters:\n  .:\n    dependencies:\n      child:\n        specifier: workspace:*\n        version: link:packages/child\n  packages/child: {}\n"
  };
  const files = () => new Map(Object.entries(data).map(([name, text]) => [name, { bytes: Buffer.from(text) }]));
  try {
    await expect(validatePackageInputs(tmp, files(), "pnpm")).resolves.toBeUndefined();
    data["pnpm-lock.yaml"] = data["pnpm-lock.yaml"].replace("link:packages/child", "link:../../outside");
    await expect(validatePackageInputs(tmp, files(), "pnpm")).rejects.toThrow();
    data["pnpm-workspace.yaml"] += "  - ../outside\n";
    await expect(validatePackageInputs(tmp, files(), "pnpm")).rejects.toThrow();
  } finally { await rm(tmp, { recursive: true, force: true }); }
});
