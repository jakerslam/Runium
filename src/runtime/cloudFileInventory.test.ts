import { describe, expect, it } from "vitest";
import { createCloudFileInventory, validateCloudFileInventory, verifyCloudFileInventory } from "./cloudFileInventory";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const files: SandboxProject["files"] = [
  { id: "a", name: "src/index.html", lang: "html", content: "\uFEFF<h1>Hello 🌍</h1>" },
  { id: "b", name: "public/icon.png", lang: "js", content: "data:image/png;base64,AAECA/8=" },
  { id: "c", name: "copy.html", lang: "html", content: "\uFEFF<h1>Hello 🌍</h1>" },
];

describe("cloud file inventory", () => {
  it("round trips exact text and binary data URLs with shared content hashes", async () => {
    const { inventory, blobs } = await createCloudFileInventory({ files });
    expect(blobs.size).toBe(2);
    const restored = await verifyCloudFileInventory(inventory, blobs);
    expect(restored).toEqual([...files].sort((a, b) => a.name < b.name ? -1 : 1));
    const again = await createCloudFileInventory({ files: [...files].reverse() });
    expect(again.inventory).toEqual(inventory);
  });

  it("rejects missing and corrupt objects before returning files", async () => {
    const { inventory, blobs } = await createCloudFileInventory({ files });
    const missing = new Map(blobs);
    missing.delete(inventory.files[0]!.sha256);
    await expect(verifyCloudFileInventory(inventory, missing)).rejects.toThrow("integrity");
    const corrupt = new Map(blobs);
    const key = inventory.files[0]!.sha256;
    corrupt.set(key, new Uint8Array(blobs.get(key)!.byteLength));
    await expect(verifyCloudFileInventory(inventory, corrupt)).rejects.toThrow("integrity");
  });

  it.each(["../secret", "/absolute", "a//b", "a/./b", "C:/file", "a\\b", "a\u0000b", "\ud800", "\ud801"])("rejects unsafe path %s", async name => {
    await expect(createCloudFileInventory({ files: [{ ...files[0]!, name }] })).rejects.toThrow("unsafe");
  });

  it("rejects unloaded bodies, duplicate identities, invalid versions and lossy text", async () => {
    await expect(createCloudFileInventory({ files: [{ ...files[0]!, unloaded: true }] })).rejects.toThrow("Load all");
    await expect(createCloudFileInventory({ files: [files[0]!, files[0]!] })).rejects.toThrow("duplicate");
    await expect(createCloudFileInventory({ files: [{ ...files[0]!, content: "\ud800" }] })).rejects.toThrow("losslessly");
    expect(() => validateCloudFileInventory({ schemaVersion: 2, files: [] })).toThrow("Unsupported");
  });

  it("rejects file and directory collisions", async () => {
    await expect(createCloudFileInventory({ files: [
      { ...files[0]!, name: "src" }, { ...files[1]!, name: "src/file.js" },
    ] })).rejects.toThrow("conflict");
  });

  it("captures metadata and bytes before asynchronous verification", async () => {
    const source = files.map(file => ({ ...file }));
    const preparing = createCloudFileInventory({ files: source });
    source[1]!.name = "../changed";
    source[1]!.content = "changed";
    const { inventory, blobs } = await preparing;
    expect(inventory.files.some(file => file.path === "../changed")).toBe(false);
    const expected = await verifyCloudFileInventory(inventory, blobs);
    const verifying = verifyCloudFileInventory(inventory, blobs);
    inventory.files[1]!.path = "../changed";
    for (const bytes of blobs.values()) bytes.fill(0);
    expect(await verifying).toEqual(expected);
  });
});
