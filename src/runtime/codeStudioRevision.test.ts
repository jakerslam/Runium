import { describe, expect, it } from "vitest";
import { forkSandboxProject, makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "./codeStudioRevision";

describe("Runium authored revision identity", () => {
  it("hashes authored project state while ignoring compiler-only fields", async () => {
    const project = makeProject("Revision", "counter");
    const first = await studioProjectRevisionId(project);
    const compiled = { ...project, sourceMapBase64: "ephemeral", preparationTrace: [] };
    expect(await studioProjectRevisionId(compiled)).toBe(first);
    expect(await studioProjectRevisionId({ ...project, name: "Renamed revision" })).not.toBe(first);
  });

  it("forks a revision with independent project and file identities", () => {
    const source = makeProject("Original", "counter");
    const fork = forkSandboxProject(source, { projectId: source.id, revisionId: "revision-hash", projectName: source.name });
    expect(fork.id).not.toBe(source.id);
    expect(fork.files.map(file => file.id).some((id, index) => id === source.files[index]?.id)).toBe(false);
    expect(fork.files.map(file => file.content)).toEqual(source.files.map(file => file.content));
    expect(fork.forkOrigin).toEqual({ projectId: source.id, revisionId: "revision-hash", projectName: source.name });
    expect(source.name).toBe("Original");
  });
});
