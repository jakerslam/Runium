import { describe, expect, it } from "vitest";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { mapVisualHtml } from "./html";
import { visualContextExcerpt } from "./visualContext";

describe("visual Vibe context", () => {
  it("includes only the selected source and bounded matching styles", () => {
    const content = '<main><h1 class="hero">Hello</h1><p>Unrelated</p></main>';
    const project = { id: "p", name: "Project", packages: [], files: [{ id: "f", name: "index.html", lang: "html", content }] } as SandboxProject;
    const ref = [...mapVisualHtml(content, { projectId: "p", fileId: "f", path: "index.html", revision: "r", buildId: "b" }).refs.values()].find(r => r.tag === "h1")!;
    const excerpt = visualContextExcerpt(project, ref, [{ fileId: "css", path: "style.css", selector: ".hero", property: "color", value: "red" }]);
    expect(excerpt).toContain('<h1 class="hero">Hello</h1>');
    expect(excerpt).toContain(".hero { color: red; }");
    expect(excerpt).not.toContain("Unrelated");
    expect(() => visualContextExcerpt({ ...project, id: "other" }, ref, [])).toThrow();
  });
});
