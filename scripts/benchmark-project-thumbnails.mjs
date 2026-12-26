import { chromium } from "@playwright/test";

// Isolated browser context; create test projects only through library controls.
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const base = process.env.RUNIUM_BENCH_URL ?? "http://127.0.0.1:5189";
const results = [];
const measure = async operation => {
  const start = performance.now();
  await operation();
  return Math.round(performance.now() - start);
};
try {
  await page.goto(base + "/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "List view" }).click();
  await page.getByLabel("Sort projects").selectOption("name");
  const action = page.getByRole("button", { name: "Actions for My Sandbox", exact: true });
  const card = page.getByRole("button", { name: "Open My Sandbox", exact: true });
  await card.waitFor();
  for (let count = 1; count <= 250; count++) {
    if ([10, 50, 100, 250].includes(count)) {
      const renderMs = await measure(async () => { await page.reload(); await card.waitFor(); });
      const search = page.getByRole("searchbox", { name: "Search projects" });
      const searchMs = await measure(async () => {
        await search.fill("My Sandbox");
        await page.getByRole("status").filter({ hasText: /projects/ }).first().waitFor();
      });
      await search.fill("");
      const scrollMs = await measure(async () => {
        await card.focus();
        await page.keyboard.press("End");
        await page.keyboard.press("Home");
      });
      results.push({ count, renderMs, searchMs, scrollMs });
      console.error(JSON.stringify(results.at(-1)));
    }
    if (count === 250) break;
    await action.click();
    await page.getByRole("button", { name: "Duplicate", exact: true }).click();
    await page.getByRole("status").filter({ hasText: "Project duplicated." }).waitFor();
    // Wait for the next card to be present before creating another.
    await page.getByRole("status").filter({ hasText: new RegExp("^" + (count + 1) + " projects$") }).waitFor();
  }
  console.log(JSON.stringify({ method: "Chromium 1440x900, isolated UI-created projects, single sample per size, includes Playwright overhead; fallback art only", results }, null, 2));
} finally { await browser.close(); }
