import { describe, expect, it } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import { mapVisualHtml } from "./html";
import { applyVisualEdits } from "./operations";
import { planVisualTokenBinding, planVisualTokenRename, planVisualTokenValue, visualTokens, visualTokenUsages } from "./tokens";

function fixture(css = ":root { --brand: #123456; --accent: var(--brand); } .card { color: var(--accent); }") {
  const project = makeProject("Web project", "website");
  return { ...project, files: project.files.map(f => f.name === "style.css" ? { ...f, content: css } : f) };
}

describe("source-native design tokens", () => {
  it("lists global tokens and edits a shared value without rewriting the stylesheet", async () => {
    const project = fixture(), revision = await studioProjectRevisionId(project);
    expect(visualTokens(project).map(t => t.name)).toEqual(["--brand", "--accent"]);
    const op = await planVisualTokenValue(project, revision, "--brand", "#abcdef", true);
    expect(applyVisualEdits(project, op.edits).files.find(f => f.name === "style.css")?.content)
      .toContain("--brand: #abcdef; --accent: var(--brand)");
    await expect(planVisualTokenValue(project, revision, "--brand", "var(--accent)", true)).rejects.toThrow("circular");
    await expect(planVisualTokenValue(project, revision, "--brand", "red; color: blue", true)).rejects.toThrow();
    await expect(planVisualTokenValue(project, revision, "--brand", "red", false)).rejects.toThrow("shared");
    await expect(planVisualTokenValue(project, revision, "--brand", "VAR(--accent)", true)).rejects.toThrow("circular");
    await expect(planVisualTokenValue(project, revision, "--brand", "url(https://example.com/image)", true)).rejects.toThrow();
    expect(visualTokenUsages(project, "--accent")).toMatchObject([{ selector: ".card", property: "color" }]);
  });
  it("renames definitions and aliases together and rejects unsafe references", async () => {
    const project = fixture(), revision = await studioProjectRevisionId(project);
    const op = await planVisualTokenRename(project, revision, "--brand", "--primary", true);
    expect(applyVisualEdits(project, op.edits).files.find(f => f.name === "style.css")?.content)
      .toContain("--primary: #123456; --accent: var(--primary)");
    const unsafe = fixture(":root { --brand: red; } .card::before { content: \"var(--brand)\"; }");
    await expect(planVisualTokenRename(unsafe, await studioProjectRevisionId(unsafe), "--brand", "--primary", true)).rejects.toThrow("unsupported");
    await expect(planVisualTokenRename(project, "stale", "--brand", "--primary", true)).rejects.toThrow("changed");
  });
  it("binds an authored element to a linked token without copying its value", async () => {
    const base = fixture(), html = base.files.find(f => f.name === "index.html")!;
    const project = { ...base, files: base.files.map(f => f.id === html.id ? { ...f, content: '<link rel="stylesheet" href="style.css"><main><p>Hello</p></main>' } : f) };
    const revision = await studioProjectRevisionId(project);
    const map = mapVisualHtml(project.files.find(f => f.id === html.id)!.content,
      { projectId: project.id, fileId: html.id, path: html.name, revision, buildId: "test" });
    const ref = [...map.refs.values()].find(r => r.tag === "p")!;
    const op = await planVisualTokenBinding(project, ref, "color", "--brand");
    expect(applyVisualEdits(project, op.edits).files.find(f => f.id === html.id)?.content)
      .toContain('<p style="color: var(--brand);">');
    await expect(planVisualTokenBinding(project, ref, "color", "--unknown")).rejects.toThrow("linked");
    const bound = applyVisualEdits(project, op.edits);
    const nextRevision = await studioProjectRevisionId(bound);
    const nextMap = mapVisualHtml(bound.files.find(f => f.id === html.id)!.content,
      { projectId: bound.id, fileId: html.id, path: html.name, revision: nextRevision, buildId: "test2" });
    const nextRef = [...nextMap.refs.values()].find(r => r.tag === "p")!;
    const rebound = await planVisualTokenBinding(bound, nextRef, "color", "--accent");
    expect(applyVisualEdits(bound, rebound.edits).files.find(f => f.id === html.id)?.content).toContain("var(--accent)");
  });
  it("excludes scoped and duplicate definitions", () => {
    expect(visualTokens(fixture(":root { --a: red; --b: blue; } .card { --a: green; --c: red; }")).map(t => t.name)).toEqual(["--b"]);
  });
});
