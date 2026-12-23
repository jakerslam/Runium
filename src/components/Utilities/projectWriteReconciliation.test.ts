import { describe, expect, it } from "vitest";
import { reconcileProjectWrites } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";
const project = (id: string, name: string) => ({ id, name, files: [], packages: [] } as SandboxProject);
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
