import { describe, expect, it, vi } from "vitest";
import { projectMetadata, putProjectFiles, sameProject, snapshotProject } from "./projectFileStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";

describe("unloaded file persistence", () => {
  const project: SandboxProject = {
    id: "p", name: "Project", packages: [],
    files: [
      { id: "a", name: "a.js", lang: "js", content: "edited" },
      { id: "b", name: "b.js", lang: "js", content: "", unloaded: true },
    ],
  };
  it("preserves unloaded bodies and writes only edited files", () => {
    const put = vi.fn(), remove = vi.fn();
    const store = { put, delete: remove } as unknown as IDBObjectStore;
    const before = { ...project, files: project.files.map(file => file.id === "a" ? { ...file, content: "old" } : file) };
    putProjectFiles(store, project, before);
    expect(put).toHaveBeenCalledExactlyOnceWith({ projectId: "p", id: "a", content: "edited" });
    expect(remove).not.toHaveBeenCalled();
  });
  it("rejects new unloaded files and keeps the marker out of stored metadata", () => {
    const store = { put: vi.fn(), delete: vi.fn() } as unknown as IDBObjectStore;
    expect(() => putProjectFiles(store, project)).toThrow("unloaded");
    expect(projectMetadata(project).files[1]).not.toHaveProperty("unloaded");
    expect(snapshotProject(project).files[1]?.unloaded).toBe(true);
    const empty = { ...project, files: project.files.map(file => file.id === "b" ? { id: file.id, name: file.name, lang: file.lang, content: "" } : file) };
    expect(sameProject(project, empty)).toBe(false);
  });
});
