import { describe, expect, it } from "vitest";
import { searchWorkspace, workspaceSearchEntries } from "./workspaceSearch";

describe("workspace search", () => {
  const entries = workspaceSearchEntries({
    projects: [{ id: "p", name: "Café dashboard" }],
    tasks: [
      { id: "a", title: "Dashboard", projectId: "p", updatedAt: 1 },
      { id: "b", title: "Dashboard settings", projectId: "q", updatedAt: 10 },
      { id: "c", title: "Fix loading", projectId: "p", description: "Dashboard" },
    ],
    sessions: [{ id: "a", title: "Dashboard", projectId: "q" }],
    pages: [{ id: "settings", name: "Settings" }],
  });

  it("ranks exact and prefix matches before contextual matches", () => {
    expect(searchWorkspace(entries, "dashboard").map(e => e.id)).toEqual(["a", "a", "b", "p", "c"]);
  });

  it("supports accents, multiple words, categories and bounded results", () => {
    expect(searchWorkspace(entries, "cafe dashboard")[0]?.id).toBe("p");
    expect(searchWorkspace(entries, "dashboard", "Tasks").map(e => e.id)).toEqual(["a", "b", "c"]);
    expect(searchWorkspace(entries, "", "All", undefined, 2)).toHaveLength(2);
    expect(searchWorkspace(entries, "absent")).toEqual([]);
  });

  it("prefers current project at equal match strength and deduplicates scoped records", () => {
    const duplicate = [...entries, entries[1]!];
    expect(searchWorkspace(duplicate, "dashboard", "All", "p").filter(e => e.category === "Tasks" && e.id === "a")).toHaveLength(1);
    expect(searchWorkspace(duplicate, "dashboard", "All", "p")[0]?.projectId).toBe("p");
  });
});
