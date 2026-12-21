import { describe, expect, it } from "vitest";
import { makeProject, buildSandboxedSrcDoc } from "./codePlaygroundHelpers";
import { DEFAULT_PLAYGROUND_CONFIG, preparePlaygroundProject, resourceTags, safeResourceUrl, tailwindBuildConfig, tailwindBuildThemeCss } from "./playgroundPipeline";
import { inlinePortableAssets, portablePlaygroundHtml } from "./playgroundExport";

describe("Playground pipeline", () => {
  it("embeds responsive image candidates without changing existing data URLs", () => {
    const files = [{ id: "small", name: "img/small.png", lang: "js" as const, content: "data:image/png;base64,YWJj" },
      { id: "large", name: "public/large.png", lang: "js" as const, content: "data:image/png;base64,ZGVm" }];
    const html = inlinePortableAssets('<img srcset="../img/small.png 1x, /large.png 2x"><img srcset="data:image/png;base64,YWJj 1x">', "pages/index.html", files, "html");
    expect(html).toContain('srcset="data:image/png;base64,YWJj 1x, data:image/png;base64,ZGVm 2x"');
    expect(html).toContain('<img srcset="data:image/png;base64,YWJj 1x">');
    expect(inlinePortableAssets('<img srcset="data:image/png;base64,YWJj 1x, /large.png 2x">', "pages/index.html", files, "html"))
      .toContain('srcset="data:image/png;base64,YWJj 1x, data:image/png;base64,ZGVm 2x"');
  });
  it("relativizes root navigation only for known pages", () => {
    const project = makeProject("Test", "counter");
    project.files.push({ id: "about", name: "pages/about.html", lang: "html", content: '<a href="/?q=1#top">Home</a><a href="/pages/about.html">Self</a><a href="//example.org">External</a><a href="/unknown">Unknown</a>' });
    project.previewDocument = "pages/about.html";
    const html = portablePlaygroundHtml(project);
    expect(html).toContain('href="../index.html?q=1#top"');
    expect(html).toContain('href="about.html"');
    expect(html).toContain('href="//example.org"');
    expect(html).toContain('href="/unknown"');
  });
  it("preserves page-specific head metadata and external scripts in portable HTML", () => {
    const project = makeProject("Test", "counter");
    project.files[0]!.content = '<html><head><title>Page &amp; title</title><meta name="description" content="Details"><link rel="stylesheet" href="local.css"><script src="https://example.org/library.js"></script></head><body><h1>Page</h1></body></html>';
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("<title>Page &amp; title</title>");
    expect(html).toContain('name="description" content="Details"');
    expect(html).toContain('src="https://example.org/library.js"');
    expect(html).not.toContain('href="local.css"');
  });
  it("inlines relative and public assets without rewriting prose or external URLs", () => {
    const files = [
      { id: "image", name: "images/logo.png", lang: "js" as const, content: "data:image/png;base64,YWJj" },
      { id: "public", name: "public/icon.png", lang: "js" as const, content: "data:image/png;base64,ZGVm" },
    ];
    const html = inlinePortableAssets('<p>images/logo.png</p><img src="../images/logo.png?v=1#x"><img src="/icon.png"><a href="https://example.org/images/logo.png">link</a>', "pages/index.html", files, "html");
    expect(html).toContain('<p>images/logo.png</p>');
    expect(html).toContain('src="data:image/png;base64,YWJj#x"');
    expect(html).toContain('src="data:image/png;base64,ZGVm"');
    expect(html).toContain('href="https://example.org/images/logo.png"');
    expect(inlinePortableAssets("body{background:url('../images/logo.png')}", "styles/main.css", files, "css")).toContain("url('data:image/png;base64,YWJj')");
  });
  it("compiles SCSS and Less without modifying the source project", async () => {
    const project = makeProject("Test", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, css: "scss" };
    project.files.find(f => f.lang === "css")!.content = "$color: #123456; @mixin paint { color: $color; } .box { @include paint; }";
    const scss = await preparePlaygroundProject(project);
    expect(scss.files.find(f => f.lang === "css")?.content).toContain("color: #123456");
    expect(project.files.find(f => f.lang === "css")?.content).toContain("$color");
    project.playground.css = "less";
    project.files.find(f => f.lang === "css")!.content = "@color: #abcdef; .box { color: @color; }";
    expect((await preparePlaygroundProject(project)).files.find(f => f.lang === "css")?.content).toContain("color: #abcdef");
  });

  it("validates the documented build-time theme subset", () => {
    expect(tailwindBuildThemeCss({ ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig: { theme: { extend: { colors: { brand: "#123456" } } } } }))
      .toContain("--color-brand: #123456");
    expect(() => tailwindBuildThemeCss({ ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig: { plugins: ["arbitrary-code"] } }))
      .toThrow("unsupported configuration at plugins");
    expect(() => tailwindBuildThemeCss({ ...DEFAULT_PLAYGROUND_CONFIG, tailwindConfig: { theme: { extend: { colors: { bad: "red;body{display:none}" } } } } }))
      .toThrow("theme.colors.bad");
  });

  it("discovers and validates declarative tailwind.config.json", () => {
    const project = makeProject("Build config", "blank");
    project.files.push({ id: "twconfig", name: "tailwind.config.json", lang: "js", content: '{"theme":{"extend":{"colors":{"brand":"#123456"},"screens":{"wide":"900px"}}}}' });
    const config = tailwindBuildConfig(project, DEFAULT_PLAYGROUND_CONFIG);
    expect(tailwindBuildThemeCss(config)).toContain("--color-brand: #123456");
    expect(tailwindBuildThemeCss(config)).toContain("--breakpoint-wide: 900px");
    project.files.find(file => file.name === "tailwind.config.json")!.content = "not json";
    expect(() => tailwindBuildConfig(project, DEFAULT_PLAYGROUND_CONFIG)).toThrow("tailwind.config.json is not valid JSON");
  });

  it("renders Markdown and transforms TypeScript only in the preview copy", async () => {
    const project = makeProject("Test", "blank");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, html: "markdown", javascript: "typescript" };
    project.files[0].content = "# A heading";
    const prepared = await preparePlaygroundProject(project);
    expect(prepared.files[0].content).toContain("<h1>A heading</h1>");
    expect(prepared.files.find(f => f.lang === "js")?.name).toBe("script.ts");
    expect(project.files[0].content).toBe("# A heading");
  });

  it("compiles inline Markdown, SCSS, and TypeScript inside an HTML document", async () => {
    const project = makeProject("Inline blocks", "blank");
    const html = '<!doctype html><html><body><main><div class="rendered"><div lang="md">**Inline markdown**</div></div></main><style lang="scss">$accent: #123456; .box { color: $accent; }</style><script lang="ts">const amount: number = 3; (window as any).inlineAmount = amount;</script></body></html>';
    project.files.find(file => file.lang === "html")!.content = html;
    const prepared = await preparePlaygroundProject(project);
    const preparedHtml = prepared.files.find(file => file.lang === "html")!.content;
    expect(preparedHtml).toContain("<strong>Inline markdown</strong>");
    expect(preparedHtml).toContain('<div class="rendered"><div><p><strong>Inline markdown</strong></p>');
    expect(preparedHtml).toContain("color: #123456");
    expect(preparedHtml).toContain('data-runium-inline-lang="ts"');
    expect(preparedHtml).not.toContain("lang=\"scss\"");
    expect(prepared.files.some(file => file.name.includes("runium_inline_") && file.lang === "css")).toBe(false);
    expect(project.files.find(file => file.lang === "html")!.content).toBe(html);

    expect(prepared.files.find(file => file.lang === "html")!.content).toContain("inlineAmount = amount");
  });

  it("rejects unsafe resource URLs and preserves configured order", () => {
    expect(safeResourceUrl("javascript:alert(1)")).toBeNull();
    expect(safeResourceUrl("https://user:pass@example.com")).toBeNull();
    const resources = [
      { id: "1", kind: "script" as const, enabled: true, url: "https://example.com/a.js" },
      { id: "2", kind: "script" as const, enabled: false, url: "https://example.com/skip.js" },
      { id: "3", kind: "script" as const, enabled: true, url: "https://example.com/b.js" },
    ];
    const tags = resourceTags(resources);
    expect(tags).not.toContain("skip.js");
    expect(tags.indexOf("a.js")).toBeLessThan(tags.indexOf("b.js"));
    expect(() => resourceTags([{ ...resources[0], url: "http://example.com" }])).toThrow();
  });

  it("exports portable HTML without the trusted-parent bridge", () => {
    const project = makeProject("Test", "counter");
    project.playground = { ...DEFAULT_PLAYGROUND_CONFIG, title: 'A "title"', bodyClass: "demo" };
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("A &quot;title&quot;");
    expect(html).toContain('class="demo"');
    expect(html).not.toContain("lycium-playground");
    expect(buildSandboxedSrcDoc(project, "token").srcDoc).toContain("lycium-playground");
  });
  it("preserves locked dependency versions and peer pins in portable imports", () => {
    const project = makeProject("Pinned", "counter");
    project.packages = ["react@19.2.0", "react-dom@19.2.0"];
    project.browserPackageLock = {
      react: { requested: "19.2.0", version: "19.2.0" },
      "react-dom": { requested: "19.2.0", version: "19.2.0", peerDependencies: { react: "^19.2.0" } },
    };
    const html = portablePlaygroundHtml(project);
    expect(html).toContain("https://esm.sh/react-dom@19.2.0?deps=react%4019.2.0");
    expect(html).toContain("https://esm.sh/react-dom@19.2.0/");
  });
});
