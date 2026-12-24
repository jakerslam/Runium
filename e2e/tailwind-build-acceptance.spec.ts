import { expect, test } from "@playwright/test";
import { SourceMapConsumer } from "source-map-js";

test("Tailwind v4 build mode generates responsive, stateful, arbitrary CSS for preview and export", async ({ page }) => {
  await page.goto("/workspace");
  const result = await page.evaluate(async () => {
    const [{ makeProject, buildSandboxedSrcDoc }, { buildPlaygroundExport }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
    ]);
    const project = makeProject("Tailwind v4 build", "blank");
    project.tailwind = true;
    project.tailwindMode = "build";
    project.playground = {
      html: "html", css: "css", javascript: "javascript", title: "Tailwind v4 build", language: "en",
      htmlClass: "", bodyClass: "", viewport: true, resources: [], head: "",
      tailwindConfig: { theme: { extend: { screens: { wide: "900px" } } } },
    };
    project.files = [
      { id: "html", name: "index.html", lang: "html", content: '<main id="target" class="hidden sm:block wide:font-bold w-[173px] bg-runiumbrand text-cssbrand hover:text-[#ff0000]">Built CSS</main>' },
      { id: "css", name: "styles.css", lang: "css", content: "@theme { --color-cssbrand: #abcdef; }" },
      { id: "tailwind-config", name: "tailwind.config.json", lang: "js", content: '{"theme":{"extend":{"colors":{"runiumbrand":"#123456"}}}}' },
    ];
    const memoryBeforeBytes = (performance as any).memory?.usedJSHeapSize ?? null;
    const started = performance.now();
    const built = await buildPlaygroundExport(project);
    const compileMs = performance.now() - started;
    const preview = buildSandboxedSrcDoc(built.compiled, "tailwind-build-acceptance").srcDoc;
    return {
      preview, exported: built.html, compileMs, memoryBeforeBytes,
      memoryAfterBytes: (performance as any).memory?.usedJSHeapSize ?? null,
      css: built.compiled.files.find(file => file.name === "__runium_tailwind_generated__.css")?.content ?? "",
      sourceId: built.compiled.buildManifest?.sourceId,
      project,
    };
  });

  expect(result.preview).not.toContain("cdn.tailwindcss.com");
  expect(result.exported).not.toContain("cdn.tailwindcss.com");
  expect(result.css).toContain("width: 173px");
  expect(result.css).toContain("--color-runiumbrand: #123456");
  expect(result.css).toContain("--color-cssbrand: #abcdef");
  expect(result.css).toContain("@media (width >= 900px)");
  expect(result.css).toContain("#ff0000");
  expect(result.compileMs).toBeGreaterThan(0);
  const sourceMapPayload = result.css.match(/sourceMappingURL=data:application\/json;charset=utf-8;base64,([^\s]+) \*\//)?.[1];
  expect(sourceMapPayload).toBeTruthy();
  const sourceMap = await page.evaluate(payload => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), char => char.charCodeAt(0)))), sourceMapPayload);
  expect(sourceMap.version).toBe(3);
  expect(sourceMap.mappings).not.toBe("");
  expect(sourceMap.sources).toContain("runium-project/styles.css");
  expect(sourceMap.sourcesContent).toContain("@theme { --color-cssbrand: #abcdef; }");
  const sourceMapConsumer = new SourceMapConsumer(sourceMap);
  let authoredCssMapping = false;
  sourceMapConsumer.eachMapping(mapping => {
    if (mapping.source === "runium-project/styles.css") authoredCssMapping = true;
  });
  expect(authoredCssMapping).toBe(true);

  const previewPage = await page.context().newPage();
  await previewPage.setViewportSize({ width: 390, height: 800 });
  await previewPage.setContent(result.preview, { waitUntil: "domcontentloaded" });
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).display)).toBe("none");
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).width)).toBe("173px");
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(18, 52, 86)");
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).color)).toBe("rgb(171, 205, 239)");

  await previewPage.setViewportSize({ width: 800, height: 800 });
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).display)).toBe("block");
  await previewPage.locator("#target").hover();
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).color)).toBe("rgb(255, 0, 0)");
  await previewPage.setViewportSize({ width: 960, height: 800 });
  await expect.poll(() => previewPage.locator("#target").evaluate(element => getComputedStyle(element).fontWeight)).toBe("700");
  const previewStyles = await previewPage.locator("#target").evaluate(element => {
    const style = getComputedStyle(element);
    return { display: style.display, width: style.width, backgroundColor: style.backgroundColor, fontWeight: style.fontWeight };
  });
  await previewPage.setContent(result.exported, { waitUntil: "domcontentloaded" });
  const exportStyles = await previewPage.locator("#target").evaluate(element => {
    const style = getComputedStyle(element);
    return { display: style.display, width: style.width, backgroundColor: style.backgroundColor, fontWeight: style.fontWeight };
  });
  expect(exportStyles).toEqual(previewStyles);
  await previewPage.close();

  console.log(`Tailwind v4 first build: ${result.compileMs.toFixed(1)} ms; generated CSS: ${new TextEncoder().encode(result.css).byteLength} bytes`);

  const changed = await page.evaluate(async (project) => {
    const { buildPlaygroundExport } = await import("/src/components/Utilities/playgroundExport.ts");
    const beforeSourceId = (await buildPlaygroundExport(project)).compiled.buildManifest?.sourceId;
    project.files[0].content = '<main id="target" class="w-[211px]">Changed</main>';
    const started = performance.now();
    const next = await buildPlaygroundExport(project);
    return { css: next.compiled.files.find(file => file.name === "__runium_tailwind_generated__.css")?.content ?? "", beforeSourceId, afterSourceId: next.compiled.buildManifest?.sourceId, html: next.html, compileMs: performance.now() - started };
  }, result.project);
  expect(changed.css).toContain("width: 211px");
  expect(changed.beforeSourceId).not.toBe(changed.afterSourceId);
  expect(changed.html).not.toContain("cdn.tailwindcss.com");
  console.log(`Tailwind v4 changed-source build: ${changed.compileMs.toFixed(1)} ms; Chromium JS heap before/after first compile: ${result.memoryBeforeBytes ?? "unavailable"}/${result.memoryAfterBytes ?? "unavailable"} bytes (does not include all WASM memory)`);
});
