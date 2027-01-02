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

it("keeps large checkout assets bounded without relaxing browser uploads", async () => {
  const { mkdtemp, realpath, mkdir, writeFile, rm } = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const { snapshotCheckout, listFiles, decodeFiles } = await import("./workspace.mjs");
  const parent = await realpath(await mkdtemp(path.join(os.tmpdir(), "runium-large-checkout-")));
  try {
    const source = path.join(parent, "source"), copies = path.join(parent, "copies");
    await mkdir(source); await mkdir(copies);
    await writeFile(path.join(source, "asset.wasm"), Buffer.alloc(5 * 1024 * 1024));
    const snapshot = await snapshotCheckout(copies, source);
    expect((await listFiles(snapshot.root, true)).size).toBe(1);
    await expect(listFiles(snapshot.root)).rejects.toThrow("File exceeds");
    expect(() => decodeFiles([{ name: "asset.txt", content: "x".repeat(5 * 1024 * 1024) }])).toThrow();
  } finally { await rm(parent, { recursive: true, force: true }); }
});

it("preserves executable scripts in checkout snapshots", async () => {
  const { chmod, stat } = await import("node:fs/promises");
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "runium-executable-")));
  try {
    const source = path.join(tmp, "source"), dest = path.join(tmp, "dest");
    await mkdir(source);
    await mkdir(dest);
    await writeFile(path.join(source, "hook"), "#!/bin/sh\nexit 0\n");
    await chmod(path.join(source, "hook"), 0o755);
    const copy = await snapshotCheckout(dest, source);
    expect((await stat(path.join(copy.root, "hook"))).mode & 0o100).toBeTruthy();
  } finally { await rm(tmp, { recursive: true, force: true }); }
});
