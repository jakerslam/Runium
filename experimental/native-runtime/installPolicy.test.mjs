import { it, expect } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { validatePackageInputs } from "./installPolicy.mjs";
it("rejects executable package configuration and non-registry dependencies", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "runium-policy-"));
  const files = (pkg, lock = "lockfileVersion: '9.0'") => new Map([
    ["package.json", { bytes: Buffer.from(JSON.stringify(pkg)) }],
    ["pnpm-lock.yaml", { bytes: Buffer.from(lock) }]
  ]);
  try {
    await expect(validatePackageInputs(root, files({ dependencies: { react: "19.0.0" } }), "pnpm")).resolves.toBeUndefined();
    await expect(validatePackageInputs(root, files({ dependencies: { x: "file:../outside" } }), "pnpm")).rejects.toThrow();
    await expect(validatePackageInputs(root, files({}, "resolution: {directory: ../outside}"), "pnpm")).rejects.toThrow();
    await expect(validatePackageInputs(root, files({ pnpm: {} }), "pnpm")).rejects.toThrow();
    await writeFile(path.join(root, ".npmrc"), "registry=https://example.invalid");
    await expect(validatePackageInputs(root, files({}), "pnpm")).rejects.toThrow();
  } finally { await rm(root, { recursive: true, force: true }); }
});
