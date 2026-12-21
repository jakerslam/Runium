import { describe, expect, it } from "vitest";
import { MAX_STUDIO_PREVIEW_STORAGE_BYTES, readStudioPreviewStorage, writeStudioPreviewStorage } from "./codeStudioPreviewStorage";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe("Code Studio preview storage", () => {
  it("persists isolated string snapshots by project", () => {
    const storage = memoryStorage();
    writeStudioPreviewStorage("project-a", { count: "2" }, storage);
    writeStudioPreviewStorage("project-b", { count: "9" }, storage);
    expect(readStudioPreviewStorage("project-a", storage)).toEqual({ count: "2" });
    expect(readStudioPreviewStorage("project-b", storage)).toEqual({ count: "9" });
  });

  it("ignores invalid or oversized stored data", () => {
    const storage = memoryStorage();
    storage.setItem("runium.preview.storage.v1:bad", "not json");
    storage.setItem("runium.preview.storage.v1:large", "x".repeat(MAX_STUDIO_PREVIEW_STORAGE_BYTES + 1));
    expect(readStudioPreviewStorage("bad", storage)).toEqual({});
    expect(readStudioPreviewStorage("large", storage)).toEqual({});
  });

  it("rejects snapshots beyond the per-project quota", () => {
    expect(() => writeStudioPreviewStorage("project", { large: "x".repeat(MAX_STUDIO_PREVIEW_STORAGE_BYTES) }, memoryStorage()))
      .toThrowError(expect.objectContaining({ name: "QuotaExceededError" }));
  });
});
