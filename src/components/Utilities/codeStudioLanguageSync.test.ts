import { describe, expect, it } from "vitest";
import { applyLanguageFileDelta, languageFileDelta } from "./codeStudioLanguageSync";

const a = { id: "a", name: "a.ts", content: "let a = 1" };
const b = { id: "b", name: "b.ts", content: "let b = 2" };

describe("language worker synchronization", () => {
  it("sends only changed content after initialization", () => {
    const initial = languageFileDelta([a, b], null);
    const snapshot = applyLanguageFileDelta([], initial.delta);
    const unchanged = languageFileDelta([a, b], initial.next);
    expect(unchanged.delta).toEqual({});
    expect(applyLanguageFileDelta(snapshot, unchanged.delta)).toBe(snapshot);
    const edited = { ...a, content: "let a = 3" };
    const change = languageFileDelta([edited, b], unchanged.next);
    expect(change.delta).toEqual({ upserts: [edited] });
    expect(applyLanguageFileDelta(snapshot, change.delta)).toEqual([edited, b]);
  });

  it("handles renames, deletion, ordering and worker restart", () => {
    const initial = languageFileDelta([a, b], null);
    const renamed = { ...a, name: "src/a.ts" };
    const change = languageFileDelta([b, renamed], initial.next);
    expect(change.delta.removed).toEqual(["a.ts"]);
    expect(applyLanguageFileDelta([a, b], change.delta)).toEqual([b, renamed]);
    const reset = languageFileDelta([renamed], null);
    expect(applyLanguageFileDelta([a, b], reset.delta)).toEqual([renamed]);
  });
});
