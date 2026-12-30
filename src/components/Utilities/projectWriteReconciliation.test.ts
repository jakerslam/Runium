import { describe, expect, it } from "vitest";
import { importLegacyBackup, mergeLegacyProjects, reconcileProjectWrites, removeUnchangedLegacyBackup } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";
const project = (id: string, name: string) => ({ id, name, files: [], packages: [] } as SandboxProject);
describe("legacy project migration", () => {
  it("recovers historical TypeScript and JSON source without changing contents", async () => {
    const legacy = { id: "typed", name: "Typed", packages: [], files: [
      { id: "source", name: "src/main.ts", lang: "ts", content: "const x: number = 1;" },
      { id: "config", name: "tsconfig.json", lang: "json", content: '{"strict":true}' },
    ] };
    let saved: SandboxProject[] = [];
    const result = await importLegacyBackup(JSON.stringify([legacy]), [], {
      isImported: () => false, markImported: () => {},
      save: async projects => { saved = projects; },
    });
    expect(result[0]?.files).toEqual(legacy.files.map(file => ({ ...file, lang: "js" })));
    expect(saved).toEqual(result);
  });
  it("removes only the exact imported backup and preserves an observed replacement", () => {
    let value: string | null = "replacement";
    const storage = { getItem: () => value, removeItem: () => { value = null; } };
    expect(removeUnchangedLegacyBackup("original", storage)).toBe(false);
    expect(value).toBe("replacement");
    expect(removeUnchangedLegacyBackup("replacement", storage)).toBe(true);
    expect(value).toBeNull();
  });
  it("never marks a failed save as imported", async () => {
    const markers = new Set<string>();
    const storage = {
      isImported: (key: string) => markers.has(key),
      markImported: (key: string) => { markers.add(key); },
      save: async () => { throw new Error("disk full"); },
    };
    await expect(importLegacyBackup(JSON.stringify([project("a", "old")]), [], storage)).rejects.toThrow("disk full");
    expect(markers.size).toBe(0);
  });
  it("imports a replacement backup independently and never removes the original value", async () => {
    const markers = new Set<string>();
    let backup = JSON.stringify([project("a", "old")]);
    const initial = backup;
    const saved: SandboxProject[][] = [];
    const storage = {
      isImported: (key: string) => markers.has(key),
      markImported: (key: string) => { markers.add(key); },
      save: async (projects: SandboxProject[]) => {
        saved.push(projects);
        backup = JSON.stringify([project("b", "replacement")]);
      },
    };
    const first = await importLegacyBackup(initial, [], storage);
    expect(backup).not.toBe(initial);
    const second = await importLegacyBackup(backup, first, storage);
    expect(second.map(p => p.id)).toEqual(["a", "b"]);
    expect(saved).toHaveLength(2);
    expect(await importLegacyBackup(initial, second, storage)).toEqual(second);
    expect(saved).toHaveLength(2);
  });
  it("rejects malformed entries without saving or marking them", async () => {
    const storage = {
      isImported: () => false,
      markImported: () => { throw new Error("unexpected marker"); },
      save: async () => { throw new Error("unexpected save"); },
    };
    for (const value of ["{", "{}", '[null]', '[{"id":"a","name":"bad","files":[{}],"packages":[]}]']) {
      await expect(importLegacyBackup(value, [], storage)).rejects.toThrow("preserved");
    }
  });
  it("preserves missing and divergent legacy projects without overwriting current data", () => {
    const current = project("a", "current"), old = project("a", "old"), missing = project("b", "missing");
    const merged = mergeLegacyProjects([current], [old, missing]);
    expect(merged).toEqual([current, { ...old, id: "a-legacy-recovery", name: "old (recovered)" }, missing]);
    expect(mergeLegacyProjects(merged, [old, missing])).toEqual(merged);
  });
  it("does not duplicate identical legacy projects", () => {
    const current = project("a", "current");
    expect(mergeLegacyProjects([current], [current])).toEqual([current]);
  });
  it("preserves an existing recovery project when its ID collides", () => {
    const current = project("a", "current"), collision = project("a-legacy-recovery", "other");
    const merged = mergeLegacyProjects([current, collision], [project("a", "old")]);
    expect(merged[1]).toEqual(collision);
    expect(merged[2].id).toBe("a-legacy-recovery-2");
  });
});
describe("project write reconciliation", () => {
  it("preserves projects added by another tab", () => {
    const old = project("a", "old"), edited = project("a", "edited"), other = project("b", "other");
    expect(reconcileProjectWrites([old, other], [edited], [old])).toEqual([edited, other]);
  });
  it("rejects conflicting updates and deletions without losing either version", () => {
    const old = project("a", "old"), remote = project("a", "remote"), edited = project("a", "edited");
    expect(() => reconcileProjectWrites([remote], [edited], [old])).toThrow(/another tab/);
    expect(() => reconcileProjectWrites([remote], [], [old])).toThrow(/another tab/);
    expect(reconcileProjectWrites([remote], [old], [old])).toEqual([remote]);
  });
  it("accepts idempotent writes and explicit deletion", () => {
    const old = project("a", "old"), edited = project("a", "edited");
    expect(reconcileProjectWrites([edited], [edited], [old])).toEqual([edited]);
    expect(reconcileProjectWrites([old], [], [old])).toEqual([]);
  });
});
