import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { createVibeContextReference, currentVibeContextReference, mergeVibeContextReferences, findVibeContextFile, testVibeContextPath } from "./vibeContextReferences";

describe("Vibe context references", () => {
  it("validates project, file identity and content revision", async () => {
    const project = makeProject("Context");
    const file = project.files[0]!;
    const ref = await createVibeContextReference(project, file.id, "diagnostic", "Syntax", "Example error");
    expect(ref).toBeTruthy();
    expect(await currentVibeContextReference(project, ref!)).toBe(true);
    expect(await currentVibeContextReference({ ...project, id: "other" }, ref!)).toBe(false);
    expect(await currentVibeContextReference({ ...project, files: project.files.map(f => f.id === file.id ? { ...f, content: f.content + " changed" } : f) }, ref!)).toBe(false);
    expect(findVibeContextFile(project, file.name + ":12:3")?.id).toBe(file.id);
  });
  it("deduplicates attachments and preserves existing context at the limit", async () => {
    const project = makeProject("Context");
    const ref = (await createVibeContextReference(project, project.files[0]!.id, "selection", "Selection", "example"))!;
    expect(mergeVibeContextReferences([ref], [{ ...ref }])).toEqual({ references: [ref], omitted: 0 });
    const full = Array.from({ length: 20 }, (_, index) => ({ ...ref, label: String(index) }));
    expect(mergeVibeContextReferences(full, [ref])).toEqual({ references: full, omitted: 1 });
    expect(mergeVibeContextReferences([ref], [{ ...ref, excerpt: "different" }]).references).toHaveLength(2);
  });
  it("resolves test identifiers and rejects missing source", async () => {
    expect(testVibeContextPath({ id: '["src/a.test.ts",1]' })).toBe("src/a.test.ts");
    expect(testVibeContextPath({ id: "invalid" })).toBe("");
    expect(await createVibeContextReference(makeProject("Context"), "missing", "selection", "", "")).toBeNull();
  });
  it("rejects stale project-wide verification even when the referenced file is unchanged", async () => {
    const project = makeProject("Context");
    const [file, other] = project.files;
    expect(file && other).toBeTruthy();
    for (const kind of ["test", "symbol", "architecture"] as const) {
      const ref = await createVibeContextReference(project, file!.id, kind, "Inspection", "Evidence");
      expect(ref?.projectRevision).toBeTruthy();
      const changed = { ...project, files: project.files.map(f => f.id === other!.id ? { ...f, content: f.content + " changed" } : f) };
      expect(await currentVibeContextReference(changed, ref!)).toBe(false);
      expect(await createVibeContextReference(changed, file!.id, kind, "Inspection", "Evidence", ref!.projectRevision)).toBeNull();
    }
  });
});
