import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(process.env.HOME_URL || "http://127.0.0.1:5632");
const results = await page.evaluate(async () => {
  const { PRESETS, makeProject, buildSandboxedSrcDoc } = await import("/src/components/Utilities/codePlaygroundHelpers.ts");
  return Object.entries(PRESETS).map(([key, preset]) => {
    const project = makeProject("Verification", key);
    const files = project.files.map(file => ({ name: file.name, length: file.content.length }));
    const { srcDoc } = buildSandboxedSrcDoc(project, "verification");
    return { key, label: preset.label, files, entry: project.entryFile ?? null,
      resources: project.playground?.resources ?? [], previewDocumentLength: srcDoc.length };
  });
});
await browser.close();
await writeFile("docs/quality/evidence/home-workspace-craftsmanship/template-sources.json", JSON.stringify(results, null, 2) + "\n");
console.log("Verified source generation for", results.length, "presets");
