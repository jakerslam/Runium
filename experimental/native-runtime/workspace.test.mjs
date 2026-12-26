import { describe, expect, it } from "vitest";
import { mkdtemp, rm, symlink, writeFile, readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { compare, decodeFiles, hash, materialize, readBytes, safePath, writeAtomic } from "./workspace.mjs";
describe("experimental workspace", () => {
  it("rejects traversal, credentials, dependency directories and duplicate paths", () => {
    for (const name of ["../x", "/tmp/x", "a\\b", ".env", "src/.env.local", ".git/config", "node_modules/x", "C:/x", ".npmrc", "keys/server.pem", "id_ed25519", "config/credentials.json", "cert.p12"])
      expect(() => safePath(name)).toThrow();
    expect(() => decodeFiles([{ name: "a", content: "x" }, { name: "a", content: "y" }])).toThrow();
  });
  it("removes the temporary file when writing fails", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "runium-write-failure-"));
    try {
      await expect(writeAtomic(root, "file.txt", undefined, null)).rejects.toThrow();
      expect(await readdir(root)).toEqual([]);
    } finally { await rm(root, { recursive: true, force: true }); }
  });
  it("preserves binary bytes, rejects symlinks and detects changed revisions", async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), "runium-native-test-"));
    const outside = await mkdtemp(path.join(os.tmpdir(), "runium-outside-test-"));
    try {
      const files = decodeFiles([{ name: "src/app.js", content: "one" }, { name: "image.png", content: "data:image/png;base64,AAEC" }]);
      const root = await materialize(parent, files);
      expect(await readBytes(root, "image.png")).toEqual(Buffer.from([0, 1, 2]));
      await writeFile(path.join(root, "src/app.js"), "external");
      await expect(writeAtomic(root, "src/app.js", Buffer.from("two"), hash("one"))).rejects.toThrow(/conflict/);
      await symlink(outside, path.join(root, "escape"), "dir");
      await expect(writeAtomic(root, "escape/file", Buffer.from("x"), null)).rejects.toThrow();
      expect(await readFile(path.join(root, "src/app.js"), "utf8")).toBe("external");
    } finally { await rm(parent, { recursive: true, force: true }); await rm(outside, { recursive: true, force: true }); }
  });
  it("preserves conflicting versions and distinguishes incoming changes", () => {
    const map = value => new Map([["a", { revision: hash(value) }]]);
    expect(compare(map("a"), map("b"), map("c")).conflicts).toEqual(["a"]);
    expect(compare(map("a"), map("a"), map("c")).incoming).toEqual(["a"]);
    expect(compare(map("a"), map("b"), map("a")).writes).toEqual(["a"]);
  });
});
