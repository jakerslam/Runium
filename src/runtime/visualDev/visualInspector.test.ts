import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { applyVisualEdits, planVisualEdit } from "./operations";

async function fixture(content: string, tag: string) {
  const initial = makeProject("Inspector", "website");
  const file = initial.files.find(f => f.name === "index.html")!;
  const project = { ...initial, files: initial.files.map(f => f.id === file.id ? { ...f, content } : f) };
  const revision = await studioProjectRevisionId(project);
  const map = mapVisualHtml(content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "test" });
  const ref = [...map.refs.values()].find(r => r.tag === tag)!;
  return { project, file, ref };
}

describe("contextual visual editing", () => {
  it("preserves other declarations when editing an individual spacing side", async () => {
    const { project, file, ref } = await fixture('<div style="padding: 1rem; color: red">Content</div>', "div");
    const op = await planVisualEdit(project, ref, { kind: "inline", property: "padding-left", value: "2rem" });
    const content = applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content;
    expect(content).toContain("padding: 1rem");
    expect(content).toContain("color: red");
    expect(content).toContain("padding-left: 2rem");
  });
  it("adds and changes inline properties without altering other source", async () => {
    const { project, file, ref } = await fixture('<main><p style="color: red; margin: 2px">Hello</p></main>', "p");
    const op = await planVisualEdit(project, ref, { kind: "inline", property: "color", value: "blue" });
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content)
      .toBe('<main><p style="color: blue; margin: 2px">Hello</p></main>');
    const added = await planVisualEdit(project, ref, { kind: "inline", property: "width", value: "120px" });
    expect(applyVisualEdits(project, added.edits).files.find(f => f.id === file.id)!.content).toContain("width: 120px");
  });

  it("rejects ambiguous, unsafe, and stale style changes", async () => {
    const { project, ref } = await fixture('<p style="color:red;color:blue">Hello</p>', "p");
    await expect(planVisualEdit(project, ref, { kind: "inline", property: "color", value: "green" })).rejects.toThrow("ambiguous");
    await expect(planVisualEdit(project, ref, { kind: "inline", property: "color", value: "red;position:fixed" })).rejects.toThrow();
    await expect(planVisualEdit(project, ref, { kind: "inline", property: "background-image", value: "url(x)" })).rejects.toThrow();
    await expect(planVisualEdit(project, { ...ref, revision: "stale" }, { kind: "inline", property: "width", value: "12px" })).rejects.toThrow("revision");
  });

  it("creates editable shapes and escaped text in an explicit container", async () => {
    const { project, file, ref } = await fixture("<main><h1>Title</h1></main>", "main");
    const shape = await planVisualEdit(project, ref, { kind: "insert", tag: "ellipse", text: "" });
    const result = applyVisualEdits(project, shape.edits).files.find(f => f.id === file.id)!.content;
    expect(result).toContain("border-radius: 50%");
    expect(result).not.toContain("data-runium-visual-ref");
    const text = await planVisualEdit(project, ref, { kind: "insert", tag: "p", text: "<script>&" });
    expect(applyVisualEdits(project, text.edits).files.find(f => f.id === file.id)!.content).toContain("<p>&lt;script&gt;&amp;</p>");
    const heading = [...mapVisualHtml("<main><h1>Title</h1></main>", ref).refs.values()].find(r => r.tag === "h1")!;
    await expect(planVisualEdit(project, heading, { kind: "insert", tag: "rectangle", text: "" })).rejects.toThrow("container");
  });
});
