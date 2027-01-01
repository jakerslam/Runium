import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { mapVisualJsx } from "./jsx";
import { applyVisualEdits } from "./operations";
import { planVisualLayout, visualLayoutModes } from "./layout";
import { planVisualResponsive, type ResponsiveChange } from "./responsive";

async function fixture(html: string, css = ".card { width: 100%; color: red; }") {
  const base = makeProject("Layout", "website");
  const file = base.files.find(f => f.name === "index.html")!;
  const sheet = base.files.find(f => f.name === "style.css")!;
  const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content: html } : f.id === sheet.id ? { ...f, content: css } : f) };
  const revision = await studioProjectRevisionId(project);
  const refs = [...mapVisualHtml(html, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "test" }).refs.values()]
    .filter(r => r.tag === "section");
  return { project, file, sheet, refs };
}

describe("professional layout editing", () => {
  it("changes direction and display together on multiple selections", async () => {
    const { project, file, refs } = await fixture('<main><section style="color: red">A</section><section>B</section></main>');
    const op = await planVisualLayout(project, refs, visualLayoutModes.column);
    const html = applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content;
    expect(html.match(/display: flex/g)).toHaveLength(2);
    expect(html.match(/flex-direction: column/g)).toHaveLength(2);
    expect(html).toContain("color: red");
    await expect(planVisualLayout(project, [{ ...refs[0]!, revision: "stale" }], visualLayoutModes.row)).rejects.toThrow("stale");
    await expect(planVisualLayout(project, refs, [{ property: "position", value: "absolute" }])).rejects.toThrow();
  });
  it("preserves static JSX styles and rejects dynamic styles", async () => {
    const { project } = await fixture("<main></main>");
    const file = { id: "jsx", name: "Card.tsx", lang: "js" as const, content: 'export const Card = () => <section style={{ color: "red" }}><span /></section>' };
    const current = { ...project, files: [...project.files, file] };
    const revision = await studioProjectRevisionId(current);
    const map = mapVisualJsx(file.content, file.name, file.id, { projectId: project.id, revision, buildId: "b" }, 10000000);
    const ref = [...map.entries.values()].find(e => e.ref.tag === "section")!.ref;
    const op = await planVisualLayout(current, [ref], visualLayoutModes.row);
    const source = applyVisualEdits(current, op.edits).files.find(f => f.id === file.id)!.content;
    expect(source).toContain('color: "red"');
    expect(source).toContain('display: "flex"');
    expect(source).toContain('flexDirection: "row"');
  });
});

describe("responsive layout editing", () => {
  const change = (fileId: string): ResponsiveChange => ({ fileId, selector: ".card", boundary: "max-width", pixels: 768,
    property: "width", value: "100%", acknowledgeShared: true });
  it("adds a breakpoint without changing base declarations", async () => {
    const { project, sheet, refs } = await fixture('<link rel="stylesheet" href="style.css"><section class="card">A</section>');
    const op = await planVisualResponsive(project, refs[0]!, change(sheet.id));
    const css = applyVisualEdits(project, op.edits).files.find(f => f.id === sheet.id)!.content;
    expect(css).toContain(".card { width: 100%; color: red; }");
    expect(css).toContain("@media (max-width: 768px)");
    expect(css).toContain(".card { width: 100%; }");
  });
  it("reuses an existing media block and rejects unsafe or unacknowledged edits", async () => {
    const { project, sheet, refs } = await fixture('<link rel="stylesheet" href="style.css"><section class="card">A</section>',
      ".card { width: 80%; } @media (max-width: 768px) { .card { color: blue; } }");
    const op = await planVisualResponsive(project, refs[0]!, change(sheet.id));
    const css = applyVisualEdits(project, op.edits).files.find(f => f.id === sheet.id)!.content;
    expect(css.match(/@media/g)).toHaveLength(1);
    expect(css).toContain("color: blue;");
    expect(css).toContain("width: 100%;");
    await expect(planVisualResponsive(project, refs[0]!, { ...change(sheet.id), value: "red; color: red" })).rejects.toThrow();
    await expect(planVisualResponsive(project, refs[0]!, { ...change(sheet.id), acknowledgeShared: false })).rejects.toThrow();
    await expect(planVisualResponsive(project, refs[0]!, { ...change(sheet.id), selector: ".other" })).rejects.toThrow();
  });
});
