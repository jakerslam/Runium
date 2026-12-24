import { expect, test } from "@playwright/test";

test("mixed-language build records executed intermediate artifacts and cache reuse", async ({ page }) => {
  await page.goto("/workspace");
  const evidence = await page.evaluate(async () => {
    const [{ makeProject }, { buildPlaygroundExport }] = await Promise.all([
      import("/src/components/Utilities/codePlaygroundHelpers.ts"),
      import("/src/components/Utilities/playgroundExport.ts"),
    ]);
    const project = makeProject("Processor provenance", "blank");
    project.files = [
      { id: "html", name: "index.njk", lang: "html", content: '<main class="notice">{{ "Verified" }}</main><script type="module" src="./script.ts"></script>' },
      { id: "css", name: "styles.scss", lang: "css", content: "$accent: #2457ce; .notice { color: $accent; }" },
      { id: "js", name: "script.ts", lang: "js", content: 'document.querySelector("main")?.setAttribute("data-ready", "yes");' },
    ];
    const first = (await buildPlaygroundExport(project)).compiled.buildManifest;
    const second = (await buildPlaygroundExport(project)).compiled.buildManifest;
    return { first, second };
  });

  expect(evidence.first).toBeDefined();
  expect(evidence.first!.executed.map(step => step.processor)).toContain("proc/nunjucks");
  expect(evidence.first!.executed.map(step => step.processor)).toContain("proc/scss");
  expect(evidence.first!.executed.map(step => step.processor)).toContain("esbuild");
  const nunjucks = evidence.first!.executed.find(step => step.processor === "proc/nunjucks")!.trace!;
  const scss = evidence.first!.executed.find(step => step.processor === "proc/scss")!.trace!;
  expect(nunjucks.input.content).toContain("{{");
  expect(nunjucks.output?.content).toContain("Verified");
  expect(scss.input.content).toContain("$accent");
  expect(scss.output?.content).toContain("#2457ce");
  expect(evidence.second?.sourceId).toBe(evidence.first?.sourceId);
  expect(evidence.second?.cacheHit).toBeTruthy();
  expect(evidence.second?.executed.some(step => step.processor === "esbuild")).toBe(false);
});
