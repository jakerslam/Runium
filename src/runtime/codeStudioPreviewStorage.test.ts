import { afterEach, describe, expect, it, vi } from "vitest";
import { commitStudioPreviewStorage, MAX_STUDIO_PREVIEW_STORAGE_BYTES, readStudioPreviewStorage, writeStudioPreviewStorage } from "./codeStudioPreviewStorage";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe("Code Studio preview storage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rejects stale previews without overwriting an acknowledged save", async () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("navigator", { locks: { request: async (_name: string, callback: () => unknown) => callback() } });
    await commitStudioPreviewStorage("project", { draft: "first" }, {});
    await expect(commitStudioPreviewStorage("project", { draft: "stale" }, {})).rejects.toThrow("changed in another window");
    expect(readStudioPreviewStorage("project", storage)).toEqual({ draft: "first" });
    await commitStudioPreviewStorage("project", { draft: "updated" }, { draft: "first" });
    expect(readStudioPreviewStorage("project", storage)).toEqual({ draft: "updated" });
  });
  it("persists isolated string snapshots by project", () => {
    const storage = memoryStorage();
    writeStudioPreviewStorage("project-a", { count: "2" }, storage);
    writeStudioPreviewStorage("project-b", { count: "9" }, storage);
    expect(readStudioPreviewStorage("project-a", storage)).toEqual({ count: "2" });
    expect(readStudioPreviewStorage("project-b", storage)).toEqual({ count: "9" });
  });

  it("preserves invalid or oversized stored data for recovery", () => {
    const storage = memoryStorage();
    storage.setItem("runium.preview.storage.v1:bad", "not json");
    storage.setItem("runium.preview.storage.v1:large", "x".repeat(MAX_STUDIO_PREVIEW_STORAGE_BYTES + 1));
    for (const id of ["bad", "large"]) {
      const key = "runium.preview.storage.v1:" + id;
      const original = storage.getItem(key);
      expect(() => readStudioPreviewStorage(id, storage)).toThrow();
      expect(() => writeStudioPreviewStorage(id, { replacement: "unsafe" }, storage)).toThrow();
      expect(storage.getItem(key)).toBe(original);
    }
  });

  it("rejects writes when reading the previous snapshot fails", () => {
    let written = false;
    const storage = { getItem: () => { throw new Error("Read failed"); }, setItem: () => { written = true; } };
    expect(() => writeStudioPreviewStorage("project", { draft: "replacement" }, storage)).toThrow("Read failed");
    expect(written).toBe(false);
  });

  it("rejects snapshots beyond the per-project quota", () => {
    expect(() => writeStudioPreviewStorage("project", { large: "x".repeat(MAX_STUDIO_PREVIEW_STORAGE_BYTES) }, memoryStorage()))
      .toThrowError(expect.objectContaining({ name: "QuotaExceededError" }));
  });

  it("rejects invalid snapshots without overwriting the previous save", () => {
    const storage = memoryStorage();
    writeStudioPreviewStorage("project", { draft: "saved" }, storage);
    for (const invalid of [null, [], new Date(), new Map(), { draft: 42 }, { ["x".repeat(8193)]: "lost" }]) {
      expect(() => writeStudioPreviewStorage("project", invalid, storage)).toThrow(TypeError);
      expect(readStudioPreviewStorage("project", storage)).toEqual({ draft: "saved" });
    }
  });

  it("round trips special property names without dropping them", () => {
    const storage = memoryStorage();
    const snapshot = Object.fromEntries([["__proto__", "kept"], ["constructor", "also kept"]]);
    writeStudioPreviewStorage("project", snapshot, storage);
    expect(Object.entries(readStudioPreviewStorage("project", storage))).toEqual(Object.entries(snapshot));
  });
});
