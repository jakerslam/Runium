import { expect, test } from "@playwright/test";

test("Dogfood IV measures five fresh browser sessions", async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const samples: Array<Record<string, number>> = [];
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const start = performance.now();
    await page.goto("/workspace?workspace=playground");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    const editor = page.getByRole("textbox", { name: "Code editor index.html" });
    await expect(editor).toBeVisible({ timeout: 15000 });
    const editorReady = performance.now() - start;
    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    await preview.locator("body").waitFor();
    const firstPreview = performance.now() - start;
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("<h1>Measured preview " + i + "</h1>");
    const run = performance.now();
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(preview.getByRole("heading", { name: "Measured preview " + i })).toBeVisible();
    const editToPreview = performance.now() - run;
    const save = performance.now();
    await page.keyboard.press("ControlOrMeta+s");
    await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
    samples.push({ editorReady, firstPreview, editToPreview, save: performance.now() - save });
    await context.close();
  }
  const summary: Record<string, { median: number; p95: number }> = {};
  for (const key of Object.keys(samples[0]!)) {
    const sorted = samples.map(sample => sample[key]!).sort((a, b) => a - b);
    summary[key] = { median: Math.round(sorted[2]!), p95: Math.round(sorted[4]!) };
  }
  const result = JSON.stringify({ method: "Five fresh Chromium contexts, 1440x900, wall milliseconds; nearest-rank p95", samples, summary }, null, 2);
  console.log("DOGFOOD_IV_PERFORMANCE " + JSON.stringify(summary));
  await info.attach("dogfood-iv-performance.json", { body: result, contentType: "application/json" });
});
