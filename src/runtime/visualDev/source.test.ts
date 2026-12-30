import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { applyVisualEdits } from "./operations";
import { planVisualSource } from "./source";

describe("object source fragments", () => {
  it("preserves surrounding source and rejects stale drafts", async () => {
    const base = makeProject("Source", "website");
    const file = base.files.find(f => f.name === "index.html")!;
    const source = "<main><h1>Original</h1><p>Keep</p></main>";
    const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content: source } : f) };
    const revision = await studioProjectRevisionId(project);
    const map = mapVisualHtml(source, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" });
    const ref = [...map.refs.values()].find(r => r.tag === "h1")!;
    const op = await planVisualSource(project, ref, "<h2>Changed</h2>");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content).toBe("<main><h2>Changed</h2><p>Keep</p></main>");
    await expect(planVisualSource({ ...project, name: "Changed" }, ref, "<h2>Changed</h2>")).rejects.toThrow("Project changed");
  });
});
