import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const results = [];
for (const theme of ["light", "dark"]) for (const width of [1440, 390]) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
  const page = await context.newPage();
  for (const name of ["overview", "library", "development", "import", "templates", "integrations", "trash", "settings"]) {
    await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5632") + "/#/home/" + name);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, theme);
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    results.push({ theme, width, page: name, violations: violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target) })) });
  }
  await context.close();
}
await browser.close();
await writeFile("docs/quality/evidence/home-workspace-craftsmanship/accessibility.json", JSON.stringify(results, null, 2) + "\n");
console.log(results.filter(r => r.violations.length).map(r => [r.theme, r.width, r.page, r.violations.map(v => v.id)]));
