import { describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { visualDevWorkspaceBindings } from "./visualDevWorkspaceBindings";

const digest = vi.hoisted(() => vi.fn());
vi.mock("../../runtime/codeStudioRevision", () => ({ studioProjectRevisionId: digest }));

describe("Visual Dev workspace persistence", () => {
  it("restores its own optimistic edit when saving fails", async () => {
    const before = makeProject("Original");
    const after = { ...before, name: "Visual" };
    const projects = { current: [before] };
    const setProjects = vi.fn();
    digest.mockResolvedValue("same");
    const bindings = visualDevWorkspaceBindings({
      projects, setProjects, flush: async () => false, projectId: before.id,
    });
    await expect(bindings.persist(before, after)).rejects.toThrow("Save failed");
    expect(projects.current).toEqual([before]);
    expect(setProjects).toHaveBeenLastCalledWith([before]);
  });

  it("preserves a newer edit when saving fails", async () => {
    const before = makeProject("Original");
    const after = { ...before, name: "Visual" };
    const newer = { ...after, name: "Concurrent edit" };
    const projects = { current: [before] };
    const setProjects = vi.fn();
    digest.mockResolvedValue("same");
    const bindings = visualDevWorkspaceBindings({
      projects, setProjects, projectId: before.id,
      flush: async () => { projects.current = [newer]; throw new Error("Storage failed"); },
    });
    await expect(bindings.persist(before, after)).rejects.toThrow("Storage failed");
    expect(projects.current).toEqual([newer]);
    expect(setProjects).toHaveBeenCalledTimes(1);
  });

  it("rejects a concurrent change while checking the revision", async () => {
    const before = makeProject("Original");
    const projects = { current: [before] };
    const setProjects = vi.fn();
    const flush = vi.fn(async () => true);
    let resume!: (value: string) => void;
    digest.mockImplementationOnce(() => new Promise<string>(resolve => { resume = resolve; })).mockResolvedValueOnce("same");
    const bindings = visualDevWorkspaceBindings({ projects, setProjects, flush, projectId: before.id });
    const saving = bindings.persist(before, { ...before, name: "Visual" });
    projects.current = [{ ...before, name: "Concurrent edit" }];
    resume("same");
    await expect(saving).rejects.toThrow("Project changed");
    expect(projects.current[0]?.name).toBe("Concurrent edit");
    expect(setProjects).not.toHaveBeenCalled();
    expect(flush).not.toHaveBeenCalled();
  });
});
