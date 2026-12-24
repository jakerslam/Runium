import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { emptyMetadata, projectTechnology, readLibraryState, reconcileLibraryState, selectLibraryProjects, writeLibraryState, LIBRARY_KEY } from "./projectLibraryModel";

function memory(initial = "{}") {
  let value = initial;
  return { getItem: (key: string) => key === LIBRARY_KEY ? value : null, setItem: (_key: string, next: string) => { value = next; } };
}
const query = { query: "", tab: "all", technology: "", git: "", collection: "", sort: "opened" };
describe("project library", () => {
  it("migrates legacy metadata without losing collections or favorites", () => {
    const storage = memory(JSON.stringify({ a: { favorite: true, collection: "Work", modified: 12, tags: ["web"] } }));
    const state = readLibraryState(storage);
    expect(state.projects.a).toMatchObject({ favorite: true, collection: "Work", modified: 12, opened: 0 });
    expect(state.collections).toEqual(["Work"]);
    writeLibraryState(storage, state);
    expect(readLibraryState(storage)).toEqual(state);
  });
  it("recovers from malformed metadata", () => {
    expect(readLibraryState(memory("{"))).toEqual({ projects: {}, collections: [] });
  });
  it("filters and sorts deterministically across local projects", () => {
    const a = makeProject("Alpha", "python"), b = makeProject("Beta", "reactTypescript"), c = makeProject("Gamma", "vanilla");
    const state = { projects: { [a.id]: { ...emptyMetadata(), favorite: true, collection: "Work", opened: 3 }, [b.id]: { ...emptyMetadata(), archived: true }, [c.id]: { ...emptyMetadata(), deleted: true } }, collections: ["Work"] };
    expect(projectTechnology(a)).toBe("Python");
    expect(projectTechnology(b)).toContain("React");
    expect(selectLibraryProjects([a,b,c], state, { ...query, query: "python", tab: "favorites", collection: "Work" })).toEqual([a]);
    expect(selectLibraryProjects([a,b,c], state, { ...query, tab: "archived" })).toEqual([b]);
    expect(selectLibraryProjects([a,b,c], state, { ...query, tab: "trash" })).toEqual([c]);
  });
  it("merges independent changes and detects conflicting edits", () => {
    const baseline = { projects: { a: emptyMetadata(), b: emptyMetadata() }, collections: [] as string[] };
    const current = structuredClone(baseline);
    current.projects.a.favorite = true;
    current.collections.push("Work");
    const desired = structuredClone(baseline);
    desired.projects.a.description = "Updated";
    const merged = reconcileLibraryState(current, desired, baseline);
    expect(merged.projects.a).toMatchObject({ favorite: true, description: "Updated" });
    expect(merged.collections).toEqual(["Work"]);
    current.projects.a.description = "Other edit";
    expect(() => reconcileLibraryState(current, desired, baseline)).toThrow(/another tab/);
  });
  it("handles hundreds of projects without changing input order", () => {
    const projects = Array.from({ length: 500 }, (_, i) => makeProject("Project " + i, "vanilla"));
    const result = selectLibraryProjects(projects, { projects: {}, collections: [] }, { ...query, query: "Project 49", sort: "name" });
    expect(result).toHaveLength(11);
    expect(projects[0]!.name).toBe("Project 0");
  });
});
