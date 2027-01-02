import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { proposeConversationVisualEdits } from "./conversation";

async function fixture() {
  const content = '<main><p style="color: red">One</p><p style="color: red">Two</p><p>Other</p></main>';
  const project = { id: "p", name: "Project", packages: [], files: [{ id: "f", name: "index.html", lang: "html", content }] } as SandboxProject;
  const projectRevision = await studioProjectRevisionId(project);
  const refs = [...mapVisualHtml(content, { projectId: "p", fileId: "f", path: "index.html", revision: projectRevision, buildId: "b" }).refs.values()];
  const keys = refs.filter(ref => ref.tag === "p").slice(0, 2).map(ref => ref.key);
  return { project, selection: { projectRevision, keys }, refs, content };
}

describe("reviewable visual conversation proposals", () => {
  it("plans a multi-selection style edit without mutating the project", async () => {
    const { project, selection, content } = await fixture();
    const result = await proposeConversationVisualEdits(project, "f", selection, JSON.stringify({
      visualEdits: [{ kind: "style", keys: selection.keys, property: "color", value: "blue" }],
    }));
    expect(result?.content.match(/color: blue/g)).toHaveLength(2);
    expect(result?.content).toContain("<p>Other</p>");
    expect(project.files[0]!.content).toBe(content);
  });
  it("rejects stale revisions, unattached targets and unsupported operations", async () => {
    const { project, selection, refs } = await fixture();
    const response = JSON.stringify({ visualEdits: [{ kind: "duplicate", keys: [selection.keys[0]] }] });
    await expect(proposeConversationVisualEdits({ ...project, name: "Changed" }, "f", selection, response)).rejects.toThrow("changed");
    await expect(proposeConversationVisualEdits(project, "f", selection, JSON.stringify({
      visualEdits: [{ kind: "duplicate", keys: [refs.at(-1)!.key] }],
    }))).rejects.toThrow("attached");
    await expect(proposeConversationVisualEdits(project, "f", selection, JSON.stringify({
      visualEdits: [{ kind: "execute", keys: selection.keys }],
    }))).rejects.toThrow("Unsupported");
  });
  it("plans a structural change for review and rejects multi-target structural changes", async () => {
    const { project, selection } = await fixture();
    const result = await proposeConversationVisualEdits(project, "f", selection, JSON.stringify({
      visualEdits: [{ kind: "duplicate", keys: [selection.keys[0]] }],
    }));
    expect(result?.content).toContain('One</p><p style="color: red">One');
    await expect(proposeConversationVisualEdits(project, "f", selection, JSON.stringify({
      visualEdits: [{ kind: "duplicate", keys: selection.keys }],
    }))).rejects.toThrow("one selected");
  });
});
