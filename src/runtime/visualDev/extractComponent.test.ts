import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualJsx } from "./jsx";
import { applyVisualEdits } from "./operations";
import { planVisualExtractComponent } from "./extractComponent";

async function fixture(content: string) {
  const base = makeProject("Components", "website");
  const file = { id: "component", name: "src/App.tsx", lang: "js" as const, content };
  const project = { ...base, files: [...base.files, file] };
  const revision = await studioProjectRevisionId(project);
  const mapped = mapVisualJsx(content, file.name, file.id, { projectId: project.id, revision, buildId: "test" }, 0);
  const ref = [...mapped.entries.values()].find(e => e.ref.tag === "section")!.ref;
  return { project, file, ref };
}

describe("static component extraction", () => {
  it("creates a named export and keeps the original native markup", async () => {
    const source = 'export default function App() { return <main><section className="card"><h2>Hello</h2></section></main>; }';
    const { project, file, ref } = await fixture(source);
    const op = await planVisualExtractComponent(project, ref, "Card");
    const next = applyVisualEdits(project, op.edits).files.find(f => f.id === file.id)!.content;
    expect(next).toContain("return <main><Card /></main>");
    expect(next).toContain('export function Card() {\n  return (<section className="card"><h2>Hello</h2></section>);');
  });
  it("rejects dynamic content, collisions and stale selections", async () => {
    const { project, ref } = await fixture('export default function App() { return <section>{value}</section>; }');
    await expect(planVisualExtractComponent(project, ref, "Card")).rejects.toThrow("static");
    await expect(planVisualExtractComponent(project, ref, "App")).rejects.toThrow("unused");
    await expect(planVisualExtractComponent(project, { ...ref, revision: "old" }, "Card")).rejects.toThrow("revision");
  });
  it("rejects children that custom components may clone", async () => {
    const { project, ref } = await fixture('export default function App() { return <Trigger><section>Open</section></Trigger>; }');
    await expect(planVisualExtractComponent(project, ref, "Card")).rejects.toThrow("custom components");
  });
  it("rejects server-only module exports", async () => {
    const { project, ref } = await fixture('"use server"; export async function App() { return <section>Open</section>; }');
    await expect(planVisualExtractComponent(project, ref, "Card")).rejects.toThrow("module");
  });
  it("rejects event handlers and refs", async () => {
    const { project, ref } = await fixture('export default function App() { return <section onClick={go}>Hello</section>; }');
    await expect(planVisualExtractComponent(project, ref, "Card")).rejects.toThrow("static");
  });
});
