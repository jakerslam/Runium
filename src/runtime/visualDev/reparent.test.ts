import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { applyVisualEdits } from "./operations";
import { canPlaceLayer, planVisualReparent } from "./reparent";
import { VisualTransaction } from "./transaction";

async function fixture(content = '<main><section><p>One</p><p>Two</p></section><section><div>Three</div></section></main>') {
  const base = makeProject("Reparent test", "website");
  const file = base.files.find(f => f.name === "index.html")!;
  const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content } : f) };
  const revision = await studioProjectRevisionId(project);
  const map = mapVisualHtml(content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "test" });
  const refs = [...map.refs.values()];
  return { project, file, map, refs, content };
}
describe("source-native layer placement", () => {
  it("moves a nested element into another container without rewriting its content", async () => {
    const { project, file, refs } = await fixture();
    const op = await planVisualReparent(project, refs.find(r => r.tag === "p")!, refs.filter(r => r.tag === "section")[1]!, "inside");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content)
      .toBe('<main><section><p>Two</p></section><section><div>Three</div><p>One</p></section></main>');
  });
  it("places before and after across containers", async () => {
    const { project, file, refs } = await fixture();
    const [one, two] = refs.filter(r => r.tag === "p");
    const div = refs.find(r => r.tag === "div")!;
    const before = await planVisualReparent(project, one!, div, "before");
    const after = await planVisualReparent(project, two!, div, "after");
    expect(applyVisualEdits(project, before.edits).files.find(f => f.id === file.id)!.content).toContain('<div>Three</div></section>');
    expect(applyVisualEdits(project, before.edits).files.find(f => f.id === file.id)!.content).toContain('<p>One</p><div>Three</div>');
    expect(applyVisualEdits(project, after.edits).files.find(f => f.id === file.id)!.content).toContain('<div>Three</div><p>Two</p>');
  });
  it("rejects cycles, unsupported parents, stale revisions and executable fragments", async () => {
    const { project, map, refs } = await fixture();
    const main = refs.find(r => r.tag === "main")!;
    const section = refs.find(r => r.tag === "section")!;
    const p = refs.find(r => r.tag === "p")!;
    expect(canPlaceLayer(main, section, "inside", map.refs)).toBe(false);
    expect(canPlaceLayer(section, p, "inside", map.refs)).toBe(false);
    await expect(planVisualReparent(project, { ...p, revision: "stale" }, section, "inside")).rejects.toThrow("stale");
    const unsafe = await fixture('<main><div><button onclick="go()">Go</button></div><section></section></main>');
    await expect(planVisualReparent(unsafe.project, unsafe.refs.find(r => r.tag === "div")!,
      unsafe.refs.find(r => r.tag === "section")!, "inside")).rejects.toThrow("safely");
  });
  it("rejects form-associated elements even when the form is outside the moved subtree", async () => {
    const { project, refs } = await fixture('<main><form><div><input name="amount"></div></form><section></section></main>');
    await expect(planVisualReparent(project, refs.find(r => r.tag === "div")!,
      refs.find(r => r.tag === "section")!, "inside")).rejects.toThrow("safely");
  });
  it("persists once and supports undo and redo after a failed save", async () => {
    const { project, refs } = await fixture();
    const op = await planVisualReparent(project, refs.find(r => r.tag === "p")!, refs.filter(r => r.tag === "section")[1]!, "inside");
    const tx = new VisualTransaction();
    let current = project;
    const persist = async (_before: typeof project, after: typeof project) => { current = after; };
    tx.begin(op);
    await expect(tx.commit(async () => current, async () => { throw new Error("disk"); })).rejects.toThrow("disk");
    expect(current).toBe(project);
    await tx.commit(async () => current, persist);
    const moved = current;
    await tx.reverse("undo", async () => current, persist);
    expect(current.files).toEqual(project.files);
    await tx.reverse("redo", async () => current, persist);
    expect(current.files).toEqual(moved.files);
  });
});
