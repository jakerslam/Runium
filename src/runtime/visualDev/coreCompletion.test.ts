import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { mapVisualJsx } from "./jsx";
import { applyVisualEdits, planVisualEdit, visualStyleRules } from "./operations";
import { planVisualBatch, planVisualGroup, planVisualDimensions } from "./batch";

async function setup(html: string, css = "") {
  const base = makeProject("Core", "website");
  const file = base.files.find(f => f.name === "index.html")!;
  const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content: html } :
    f.name === "style.css" ? { ...f, content: css } : f) };
  const revision = await studioProjectRevisionId(project);
  const map = mapVisualHtml(html, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" });
  return { project, file, map, revision };
}
describe("visual core source ownership", () => {
  it("plans all selected files atomically and rejects stale targets", async () => {
    const { project, map } = await setup("<main><p>A</p><p>B</p></main>");
    const refs = [...map.refs.values()].filter(r => r.tag === "p");
    const op = await planVisualBatch(project, refs, { kind: "inline", property: "color", value: "red" });
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === refs[0]!.fileId)!.content).toContain('<p style="color: red;">B');
    await expect(planVisualBatch(project, [refs[0]!, { ...refs[1]!, revision: "old" }], { kind: "text", value: "x" })).rejects.toThrow();
  });
  it("inserts and edits SVG without duplicating case adjusted attributes", async () => {
    const { project, file, map } = await setup('<main><svg viewBox="0 0 10 10"><rect width="4" height="4"/></svg></main>');
    const svg = [...map.refs.values()].find(r => r.tag === "svg")!;
    const op = await planVisualEdit(project, svg, { kind: "svg", name: "viewBox", value: "0 0 20 20" });
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content)
      .toBe('<main><svg viewBox="0 0 20 20"><rect width="4" height="4"/></svg></main>');
    const main = [...map.refs.values()].find(r => r.tag === "main")!;
    const shape = await planVisualEdit(project, main, { kind: "shape", shape: "star" });
    expect(applyVisualEdits(project, shape.edits).files.find(f => f.id === file.id)!.content).toContain("<polygon");
    await expect(planVisualEdit(project, svg, { kind: "svg", name: "onclick", value: "alert(1)" })).rejects.toThrow();
  });
  it("commits two dimensions in one source edit", async () => {
    const { project, file, map } = await setup('<main><p style="width: 20px; height: 30px">A</p></main>');
    const ref = [...map.refs.values()].find(r => r.tag === "p")!;
    const op = await planVisualDimensions(project, ref, "40px", "50px");
    const content = applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content;
    expect(content).toContain("width: 40px; height: 50px");
    expect(op.edits).toHaveLength(1);
  });
  it("maps JSX literals, preserves expressions and rejects dynamic styles", async () => {
    const { project, revision } = await setup("<main></main>");
    const source = 'export const Card = () => <section><h1>Hello</h1><p style={{ color: "red" }}>World</p><span style={dynamic}>{name}</span></section>';
    const file = { id: "jsx", name: "Card.tsx", content: source, lang: "js" as const };
    const current = { ...project, files: [...project.files, file] };
    const rev = await studioProjectRevisionId(current);
    const mapped = mapVisualJsx(source, file.name, file.id, { projectId: project.id, revision: rev, buildId: "b" }, 10000000);
    const refs = [...mapped.entries.values()].map(e => e.ref);
    expect(mapped.instrumented).toContain("data-runium-visual-ref");
    const heading = refs.find(r => r.tag === "h1")!;
    const edit = await planVisualEdit(current, heading, { kind: "text", value: "Hi {user}" });
    expect(applyVisualEdits(current, edit.edits).files.find(f => f.id === file.id)!.content).toContain("Hi &#123;user&#125;");
    const span = refs.find(r => r.tag === "span")!;
    await expect(planVisualEdit(current, span, { kind: "inline", property: "color", value: "blue" })).rejects.toThrow("Dynamic");
    await expect(planVisualEdit(current, { ...heading, revision }, { kind: "text", value: "x" })).rejects.toThrow();
  });
  it("groups only contiguous siblings and preserves responsive rules", async () => {
    const { project, map, file } = await setup('<link rel="stylesheet" href="style.css"><main><p>A</p> <p>B</p><i>C</i></main>',
      'p { color: red } @media (max-width: 600px) { p { color: blue } }');
    const refs = [...map.refs.values()].filter(r => r.tag === "p");
    const group = await planVisualGroup(project, refs);
    expect(applyVisualEdits(project, group.edits).files.find(f => f.id === file.id)!.content).toContain("<div><p>A</p> <p>B</p></div>");
    const rules = visualStyleRules(project, refs[0]!);
    expect(rules.map(r => r.media ?? "base")).toEqual(["base", "(max-width: 600px)"]);
    const rule = rules[1]!;
    const op = await planVisualEdit(project, refs[0]!, { kind: "css", fileId: rule.fileId, selector: "p", property: "color", value: "green", media: rule.media, acknowledgeShared: true });
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === rule.fileId)!.content).toContain("@media (max-width: 600px) { p { color: green } }");
  });
});
