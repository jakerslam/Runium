import { describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { visualDevWorkspaceBindings } from "./visualDevWorkspaceBindings";

const digest = vi.hoisted(() => vi.fn());
vi.mock("../../runtime/codeStudioRevision", () => ({ studioProjectRevisionId: digest }));

describe("Visual Dev workspace persistence", () => {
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
