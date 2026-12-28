// Measure rendered workspace readiness in an isolated browser profile.
import { chromium, expect } from "@playwright/test";

const url = process.env.RUNIUM_DOGFOOD_URL || "http://127.0.0.1:5173/";
const iterations = Number(process.env.RUNIUM_VIEW_ITERATIONS || 8);
if (!Number.isInteger(iterations) || iterations < 2 || iterations > 100) {
  throw new Error("RUNIUM_VIEW_ITERATIONS must be an integer from 2 to 100.");
}
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
const samples = { "Simple Dev": [], "Pro Dev": [], "Vibe Code": [] };
try {
  await page.goto(url);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByRole("textbox", { name: "Project name" }).fill("Isolated view readiness");
  await page.getByRole("dialog").getByRole("button", { name: "Create project", exact: true }).click();
  await page.waitForURL(/#\/studio\//);
  for (let i = 0; i < iterations; i++) {
    for (const mode of Object.keys(samples)) {
      const start = performance.now();
      const selector = page.getByRole("button", { name: mode, exact: true });
      await selector.click();
      await expect(selector).toHaveAttribute("aria-pressed", "true");
      const content = mode === "Vibe Code"
        ? page.getByLabel("Message Runium")
        : page.getByRole("textbox", { name: "Code editor index.html" }).first();
      await expect(content).toBeVisible();
      samples[mode].push(Math.round(performance.now() - start));
    }
  }
  if (errors.length) throw new Error("Browser errors: " + errors.join("; "));
  const summary = Object.fromEntries(Object.entries(samples).map(([mode, values]) => {
    const warm = values.slice(1).sort((a, b) => a - b);
    const percentile = p => warm[Math.ceil(warm.length * p) - 1];
    return [mode, { firstMs: values[0], warmP50Ms: percentile(0.5), warmP95Ms: percentile(0.95) }];
  }));
  console.log(JSON.stringify({ url, iterations, samplesMs: samples, summary, pageErrors: errors }, null, 2));
} finally {
  await browser.close();
}
