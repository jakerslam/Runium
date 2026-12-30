import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { mapVisualJsx } from "./jsx";
import { elementSource, planVisualCreation, planVisualDocument } from "./creation";
import { applyVisualEdits } from "./operations";
import { VisualTransaction } from "./transaction";

describe("source native creation", () => {
  it("creates an initial element without a selection and rejects stale revisions", async () => {
    const base = makeProject("Empty", "website");
    const file = base.files.find(f => f.name === "index.html")!;
    const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content: "<!doctype html><html><body></body></html>" } : f) };
    const op = await planVisualCreation(project, file.id, null, "root", "heading", "Hello <world>");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content).toContain("<h2>Hello &lt;world&gt;</h2>");
    const tx = new VisualTransaction();
    tx.begin(op);
    await expect(tx.commit(async () => ({ ...project, name: "Changed" }), async () => {})).rejects.toThrow("Project changed");
  });
  it("inserts inside and beside mapped elements without replacing other source", async () => {
    const base = makeProject("Structure", "website");
    const file = base.files.find(f => f.name === "index.html")!;
    const source = "<main><section><p>Original</p></section></main>";
    const project = { ...base, files: base.files.map(f => f.id === file.id ? { ...f, content: source } : f) };
    const revision = await studioProjectRevisionId(project);
    const map = mapVisualHtml(source, { projectId: project.id, fileId: file.id, path: file.name, revision, buildId: "b" });
    const section = [...map.refs.values()].find(r => r.tag === "section")!;
    const op = await planVisualCreation(project, file.id, section, "inside", "button", "Save");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content).toContain("<p>Original</p>\n<button");
    await expect(planVisualCreation(project, file.id, { ...section, revision: "old" }, "inside", "heading")).rejects.toThrow();
  });
  it("inserts into JSX using valid JSX and escapes text", async () => {
    const base = makeProject("JSX", "website");
    const source = "export const App = () => <main></main>;";
    const file = { id: "jsx", name: "App.tsx", lang: "js" as const, content: source };
    const project = { ...base, files: [...base.files, file] };
    const revision = await studioProjectRevisionId(project);
    const map = mapVisualJsx(source, file.name, file.id, { projectId: project.id, revision, buildId: "b" }, 10000000);
    const ref = [...map.entries.values()][0]!.ref;
    const op = await planVisualCreation(project, file.id, ref, "inside", "heading", "{Hello}");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content).toContain("&#123;Hello&#125;");
  });
  it("creates a document only when absent and keeps failed saves unacknowledged", async () => {
    const base = makeProject("Blank", "website");
    const project = { ...base, files: base.files.filter(f => !/\.html?$/i.test(f.name)) };
    const op = await planVisualDocument(project);
    const tx = new VisualTransaction();
    tx.begin(op);
    await expect(tx.commit(async () => project, async () => { throw new Error("Storage failed"); })).rejects.toThrow("Storage failed");
    await expect(tx.reverse("undo", async () => project, async () => {})).rejects.toThrow("No visual operation");
    await expect(planVisualDocument(base)).rejects.toThrow("already exists");
    expect(() => elementSource("link", "Unsafe", "javascript:alert(1)")).toThrow();
    expect(() => elementSource("link", "Unsafe", "javascript:foo")).toThrow();
  });
  it("undoes and redoes a newly persisted document", async () => {
    const base = makeProject("Blank", "website");
    let current = { ...base, files: base.files.filter(f => !/\.html?$/i.test(f.name)) };
    const tx = new VisualTransaction();
    const op = await planVisualDocument(current);
    tx.begin(op);
    const persist = async (_before: typeof current, after: typeof current) => { current = after; };
    await tx.commit(async () => current, persist);
    expect(current.previewDocument).toBe(op.createDocument?.name);
    await tx.reverse("undo", async () => current, persist);
    expect(current.files.some(f => f.id === op.createDocument?.id)).toBe(false);
    await tx.reverse("redo", async () => current, persist);
    expect(current.files.some(f => f.id === op.createDocument?.id)).toBe(true);
  });
});
