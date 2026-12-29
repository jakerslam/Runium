import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { studioArchive } from "../codeStudioExport";
import { buildPlaygroundPages } from "../../components/Utilities/playgroundExport";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml, resolveVisualRef } from "./html";
import { applyVisualEdits, planVisualEdit } from "./operations";
import { VisualTransaction } from "./transaction";
import { readVisualObservation } from "./bridge";

async function fixture() {
  const project = makeProject("Test", "website");
  const file = project.files.find(f => f.name === "index.html")!;
  const revision = await studioProjectRevisionId(project);
  const map = mapVisualHtml(file.content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "build" });
  const ref = [...map.refs.values()].find(r => r.tag === "h1")!;
  return { project, file, revision, map, ref };
}
describe("visual source foundations", () => {
  it("maps Unicode, entities, nesting and void elements without changing source", () => {
    const source = '<!doctype html><body><!-- comment --><main><h1>🌍 &amp; café</h1><img src="a"></main></body>';
    const map = mapVisualHtml(source, { projectId:"p",fileId:"f",path:"a.html",revision:"r",buildId:"b" });
    const heading = [...map.refs.values()].find(r => r.tag === "h1")!;
    expect(source.slice(heading.text!.start, heading.text!.end)).toBe("🌍 &amp; café");
    expect(map.refs.get(heading.parent!)?.tag).toBe("main");
    expect(map.instrumented).toContain('data-runium-visual-ref=');
    expect(source).not.toContain('data-runium-visual-ref=');
    expect(() => resolveVisualRef(map, heading.key, "old", "r")).toThrow();
    expect(() => mapVisualHtml('<p data-runium-visual-ref="x">x</p>', heading)).toThrow();
    expect(() => mapVisualHtml('<p a="1" a="2">x</p>', heading)).toThrow();
  });
  it("plans minimal text and CSS edits, rejects stale and shared targets", async () => {
    const { project, file, ref } = await fixture();
    const op = await planVisualEdit(project, ref, { kind:"text",value:"Hello <world>" });
    const next = applyVisualEdits(project, op.edits);
    expect(next.files.find(f => f.id === file.id)!.content).toBe(file.content.replace("My Website</h1>", "Hello &lt;world&gt;</h1>"));
    await expect(planVisualEdit(next, ref, { kind:"text",value:"stale" })).rejects.toThrow("revision");
    const css = project.files.find(f => f.name === "style.css")!;
    const request = { kind:"css" as const,fileId:css.id,selector:"h1",property:"font-size",value:"32px",acknowledgeShared:false };
    await expect(planVisualEdit(project, ref, request)).rejects.toThrow();
    const style = await planVisualEdit(project, ref, { ...request, acknowledgeShared:true });
    expect(applyVisualEdits(project, style.edits).files.find(f => f.id === css.id)!.content)
      .toBe(css.content.replace("clamp(2.5rem, 8vw, 6rem)", "32px"));
  });
  it("rejects overlap, collisions and unsupported text", async () => {
    const { project, file, ref } = await fixture();
    const edit = { fileId:file.id,start:0,end:2,expected:file.content.slice(0,2),replacement:"x" };
    expect(() => applyVisualEdits(project,[edit,edit])).toThrow("Overlapping");
    expect(() => applyVisualEdits(project,[{...edit,expected:"bad"}])).toThrow();
    const op = await planVisualEdit(project, ref, {kind:"duplicate"});
    expect(applyVisualEdits(project,op.edits).files.find(f => f.id === file.id)!.content).toContain("</h1><h1>");
  });
  it("commits only after persistence, cancels, and reverses without overwriting external edits", async () => {
    const { project, ref } = await fixture();
    let current = project;
    const tx = new VisualTransaction();
    const op = await planVisualEdit(project, ref, { kind:"text",value:"Changed" });
    tx.begin(op); tx.cancel();
    await expect(tx.commit(async () => current, async () => {})).rejects.toThrow();
    tx.begin(op);
    await expect(tx.commit(async () => current, async () => { throw new Error("disk"); })).rejects.toThrow("disk");
    expect(current).toBe(project);
    const persist = async (_before: typeof project, after: typeof project) => { current = after; };
    await tx.commit(async () => current, persist);
    await tx.reverse("undo", async () => current, persist);
    expect(current.files).toEqual(project.files);
    await tx.reverse("redo", async () => current, persist);
    current = { ...current, files: current.files.map(f => f.id === ref.fileId ? {...f, content:f.content + "external"} : f) };
    await expect(tx.reverse("undo", async () => current, persist)).rejects.toThrow("changed");
  });
  it("preserves unrelated bytes across generated text edits", async () => {
    const { project, file, revision } = await fixture();
    for (let i = 0; i < 40; i++) {
      const content = `<!-- ${i} -->\r\n<main><p data-n="${i}">old &amp; text</p><img src="x"></main>`;
      const current = { ...project, files: project.files.map(f => f.id === file.id ? { ...f, content } : f) };
      const rev = await studioProjectRevisionId(current);
      const map = mapVisualHtml(content, { projectId: project.id, fileId: file.id, path: file.name, revision: rev, buildId: "b" });
      const ref = [...map.refs.values()].find(r => r.tag === "p")!;
      const op = await planVisualEdit(current, ref, { kind: "text", value: `🌍 <${i}>` });
      expect(applyVisualEdits(current, op.edits).files.find(f => f.id === file.id)!.content)
        .toBe(content.replace("old &amp; text", `🌍 &lt;${i}&gt;`));
      await expect(planVisualEdit(current, { ...ref, projectId: "other", revision }, { kind: "text", value: "x" })).rejects.toThrow();
    }
  });
  it("exports only authored source after a visual edit", async () => {
    const { project, ref } = await fixture();
    const op = await planVisualEdit(project, ref, { kind: "text", value: "Exported" });
    const next = applyVisualEdits(project, op.edits);
    const archive = unzipSync(studioArchive(next.files));
    expect(strFromU8(archive["index.html"]!)).toContain("<h1>Exported</h1>");
    for (const body of Object.values(archive)) expect(strFromU8(body)).not.toContain("data-runium-visual-ref");
  });
  it("keeps inspection metadata out of generated pages", async () => {
    const { project, ref } = await fixture();
    const op = await planVisualEdit(project, ref, { kind: "text", value: "Exported" });
    const pages = await buildPlaygroundPages(applyVisualEdits(project, op.edits));
    expect(pages.some(page => page.html.includes("Exported"))).toBe(true);
    for (const page of pages) expect(page.html).not.toContain("data-runium-visual-ref");
  });
  it("edits attributes without rewriting quote style", async () => {
    const { project, ref, file } = await fixture();
    const nextOp = await planVisualEdit(project, ref, { kind: "attribute", name: "title", value: "A & B" });
    const next = applyVisualEdits(project, nextOp.edits);
    expect(next.files.find(f => f.id === file.id)!.content).toContain('<h1 title="A &amp; B">');
  });
  it("ignores forged messages from other frames", async () => {
    const { map, revision } = await fixture();
    expect(readVisualObservation({source:null,data:{type:"runium-visual-selection"}} as MessageEvent,null,"s","build",map,revision)).toBeNull();
  });
});

describe("visual workspace source operations", () => {
  it("edits inline declarations and preserves unrelated source", async () => {
    const { project, file } = await fixture();
    const content = '<main><p style="color: red; padding: 4px;">Hello</p></main>';
    const current = { ...project, files: project.files.map(f => f.id === file.id ? { ...f, content } : f) };
    const revision = await studioProjectRevisionId(current);
    const map = mapVisualHtml(content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" });
    const ref = [...map.refs.values()].find(r => r.tag === "p")!;
    const op = await planVisualEdit(current, ref, { kind: "inline", property: "color", value: "blue" });
    expect(applyVisualEdits(current, op.edits).files.find(f => f.id === file.id)?.content).toBe(content.replace("red", "blue"));
    const added = await planVisualEdit(current, ref, { kind: "inline", property: "font-size", value: "20px" });
    expect(applyVisualEdits(current, added.edits).files.find(f => f.id === file.id)?.content).toContain("font-size: 20px;");
    await expect(planVisualEdit(current, ref, { kind: "inline", property: "color", value: 'red" onclick="x' })).rejects.toThrow();
  });

  it("moves, inserts and deletes explicit elements while preserving source", async () => {
    const { project, file } = await fixture();
    const content = "<main>\n  <p>One</p>\n  <p>Two</p>\n</main>";
    const current = { ...project, files: project.files.map(f => f.id === file.id ? { ...f, content } : f) };
    const revision = await studioProjectRevisionId(current);
    const map = mapVisualHtml(content, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" });
    const [main, first] = [...map.refs.values()];
    const move = await planVisualEdit(current, first!, { kind: "move", direction: "down" });
    expect(applyVisualEdits(current, move.edits).files.find(f => f.id === file.id)?.content).toBe("<main>\n  <p>Two</p>\n  <p>One</p>\n</main>");
    const insert = await planVisualEdit(current, main!, { kind: "insert", tag: "p", text: "<new>" });
    expect(applyVisualEdits(current, insert.edits).files.find(f => f.id === file.id)?.content).toContain("<p>&lt;new&gt;</p>");
    const remove = await planVisualEdit(current, first!, { kind: "delete" });
    expect(applyVisualEdits(current, remove.edits).files.find(f => f.id === file.id)?.content).not.toContain("One");
  });

  it("rejects stylesheets not linked by the authored document", async () => {
    const { project, file, ref } = await fixture();
    const css = project.files.find(f => f.name === "style.css")!;
    const unlinked = { ...project, files: project.files.map(f => f.id === file.id ? { ...f, content: f.content.replace('href="style.css"', 'href="other.css"') } : f) };
    const revision = await studioProjectRevisionId(unlinked);
    await expect(planVisualEdit(unlinked, { ...ref, revision }, { kind: "css", fileId: css.id, selector: "h1", property: "font-size", value: "32px", acknowledgeShared: true })).rejects.toThrow();
  });
});

it("rejects structural edits on implicitly closed elements and reconstructed locations", async () => {
  const { project, file } = await fixture();
  const content = '<main><div id="outer"><div>x</div></main>';
  const current = { ...project, files: project.files.map(f => f.id === file.id ? { ...f, content } : f) };
  const revision = await studioProjectRevisionId(current);
  const context = { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" };
  const map = mapVisualHtml(content, context);
  const outer = [...map.refs.values()].find(ref => ref.attributeValues.id === "outer")!;
  await expect(planVisualEdit(current, outer, { kind: "insert", tag: "p", text: "unsafe" })).rejects.toThrow();
  expect(() => mapVisualHtml("<p><b>one<i>two</b>three</i>", context)).toThrow("ambiguous");
});
