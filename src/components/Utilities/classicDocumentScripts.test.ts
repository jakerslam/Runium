import { expect, it } from "vitest";
import { canInlineClassicDocument, inlineClassicDocumentScripts } from "./classicDocumentScripts";
import { compileSandboxProject } from "./codePlaygroundCompiler";
import { buildSandboxedSrcDoc, makeProject } from "./codePlaygroundHelpers";
import { portablePlaygroundHtml } from "./playgroundExport";

it("escapes preview storage before embedding it in an inline script", () => {
  const project = makeProject("Storage", "blank");
  const { srcDoc } = buildSandboxedSrcDoc(project, "test", {
    projectId: project.id,
    instanceId: "test-instance",
    values: { text: "</script><script>alert(1)</script>" },
  });
  expect(srcDoc).toContain('\\u003c/script>\\u003cscript>alert(1)\\u003c/script>');
  expect(srcDoc).not.toContain("</script><script>alert(1)</script>");
});

it("preserves ordered classic scripts in preview and export", async () => {
  const project = makeProject("Classic", "blank");
  project.previewDocument = "index.html";
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: '<html><head><script src="first.js"></script></head><body><script src="second.js" defer></script></body></html>' },
    { id: "a", name: "first.js", lang: "js", content: 'var shared = "first";' },
    { id: "b", name: "second.js", lang: "js", content: 'console.log(shared);' },
  ];
  expect(canInlineClassicDocument(project.files[0]!.content, "index.html", project.files)).toBe(true);
  expect(inlineClassicDocumentScripts(project.files[0]!.content, "index.html", project.files)).toContain('defer crossorigin="anonymous" src="data:');
  const compiled = await compileSandboxProject(project);
  expect(compiled.classicDocumentScripts).toBe(true);
  for (const html of [buildSandboxedSrcDoc(compiled, "test").srcDoc, portablePlaygroundHtml(compiled)]) {
    expect(html).toContain("var%20shared");
    expect(html).toContain("console.log(shared)");
    expect(html.indexOf("var%20shared")).toBeLessThan(html.indexOf("console.log(shared)"));
  }
});

it("resolves unquoted classic script URLs without treating data-src as src", async () => {
  const project = makeProject("Unquoted", "blank");
  project.previewDocument = "index.html";
  project.files = [
    { id: "html", name: "index.html", lang: "html", content: '<html><body><script data-src=wrong.js src=app.js defer></script></body></html>' },
    { id: "js", name: "app.js", lang: "js", content: 'document.body.dataset.ready = "yes";' },
  ];
  const compiled = await compileSandboxProject(project);
  expect(compiled.classicDocumentScripts).toBe(true);
  const html = buildSandboxedSrcDoc(compiled, "test").srcDoc;
  expect(html).toContain('data-src=wrong.js defer crossorigin="anonymous" src="data:');
  expect(html).toContain("document.body.dataset.ready");
});

it("removes only actual source and integrity attributes when rewriting scripts", () => {
  const files: Parameters<typeof inlineClassicDocumentScripts>[2] = [
    { id: "js", name: "app.js", lang: "js", content: "console.log('ok')" },
  ];
  const html = inlineClassicDocumentScripts('<script data-note=" src=wrong" src=app.js integrity=sha256-example></script>', "index.html", files);
  expect(html).toContain('data-note=" src=wrong"');
  expect(html).not.toContain("integrity=");
  expect(html).not.toContain("src=app.js");
  expect(html).toContain('src="data:');
});
