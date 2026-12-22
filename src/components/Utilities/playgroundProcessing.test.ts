import { describe, expect, it } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, preparePlaygroundProject, resourceTags, resourceVersion, tailwindBuildConfig, tailwindBuildThemeCss } from "./playgroundPipeline";
import { processPlaygroundCss } from "./playgroundCssProcessing";

describe("Playground processing", () => {
  it("creates a Python starter with real source line breaks", () => {
    const project = makeProject("Python", "python");
    const source = project.files.find(file => file.name === "main.py")?.content;
    expect(source).toContain('def main():\n    print("Hello from Runium Python")');
    expect(source).not.toContain("\\n");
  });
  it("merges nested Tailwind theme tokens and rejects hidden invalid config", () => {
    const project = makeProject("Theme", "blank");
    project.files.push({ id: "theme", name: "tailwind.config.json", lang: "js", content: JSON.stringify({ theme: { colors: { brand: { 100: "pink", 500: "red" } } } }) });
    const config = { ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig: { theme: { colors: { brand: { 500: "blue" } } } } };
    const css = tailwindBuildThemeCss(tailwindBuildConfig(project, config));
    expect(css).toContain("--color-brand-100: pink");
    expect(css).toContain("--color-brand-500: blue");
    project.files.at(-1)!.content = '{"theme":{"colors":null}}';
    expect(() => tailwindBuildConfig(project, config)).toThrow(/theme.colors/);
  });
  it("runs the optional PostCSS nesting plugin before browser prefixing", async () => {
    const result = await processPlaygroundCss(".card { & .title { user-select: none } }", { reset: "none", order: "reset-first", nesting: true, prefixes: true }, "styles.css");
    expect(result).toContain(".card .title");
    expect(result).toContain("-webkit-user-select");
    await expect(processPlaygroundCss(".card {", { reset: "none", order: "reset-first", nesting: true, prefixes: false }, "styles.css")).rejects.toThrow("styles.css");
  });
  it("rejects duplicate enabled resources even after URL edits", () => {
    const resource = { id: "one", kind: "script" as const, enabled: true, url: "https://example.com/lib.js" };
    expect(() => resourceTags([resource, { ...resource, id: "two" }])).toThrow("Duplicate external script resource");
    expect(() => resourceTags([resource, { ...resource, id: "two", enabled: false }])).not.toThrow();
  });
  it("identifies pinned CDN versions without guessing unversioned URLs", () => {
    expect(resourceVersion("https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.js")).toBe("4.4.9");
    expect(resourceVersion("https://unpkg.com/@scope/pkg@2.1.0/index.js")).toBe("2.1.0");
    expect(resourceVersion("https://example.com/script.js")).toBeNull();
  });
  it("reports CSS processing errors with the source filename", async () => {
    await expect(processPlaygroundCss("a { color red; }", { reset: "none", order: "reset-first", prefixes: true }, "styles.css"))
      .rejects.toThrow("styles.css");
  });
  it("shares initialization across concurrent prefix requests", async () => {
    const results = await Promise.all(["a", "b", "c"].map(selector =>
      processPlaygroundCss(`${selector}{user-select:none}`, { reset: "none", order: "reset-first", prefixes: true }, "styles.css")
    ));
    expect(results.every(css => css.includes("-webkit-user-select"))).toBe(true);
  });
  it("prefixes CSS and orders resets without changing authored source", async () => {
    const css = await processPlaygroundCss("a{user-select:none}", { reset: "reset", order: "reset-first", prefixes: true }, "styles.css");
    expect(css).toContain("-webkit-user-select");
    expect(css.indexOf("box-sizing")).toBeLessThan(css.indexOf("user-select"));
    const normalize = await processPlaygroundCss("/* custom */", { reset: "normalize", order: "reset-last", prefixes: false }, "styles.css");
    expect(normalize.indexOf("custom")).toBeLessThan(normalize.indexOf("normalize.css"));
  });
  it("compiles CoffeeScript only in the preview", async () => {
    const project = makeProject("Coffee", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, javascript: "coffee" };
    const js = project.files.find(f=>f.lang==="js")!;
    js.content = "square = (x) -> x * x";
    const compiled = await preparePlaygroundProject(project);
    expect(compiled.files.find(f=>f.id===js.id)?.content).toContain("function");
    expect(js.content).toContain("->");
  });
  it("marks ordered resource elements for observed loading", () => {
    expect(resourceTags([{id:"one",kind:"script",enabled:true,url:"https://example.com/lib.js"}])).toContain('data-lycium-resource="one"');
  });
});
