import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const base = process.env.RUNIUM_HOME_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch();
const samples = [];
try {
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.homeShift = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.homeShift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(base);
    await page.getByRole("heading", { name: /One workspace/ }).waitFor();
    const readyMs = Math.round(await page.evaluate(() => performance.now()));
    await page.locator(".home-workbench-evidence img").evaluate(image => image.decode());
    samples.push(await page.evaluate(readyMs => ({
      readyMs,
      domContentLoadedMs: Math.round(performance.getEntriesByType("navigation")[0]?.domContentLoadedEventEnd ?? 0),
      transferredBytes: performance.getEntriesByType("resource").reduce((n, e) => n + (e.transferSize || 0), 0),
      layoutShift: window.homeShift
    }), readyMs));
    if (i === 0) {
      await page.evaluate(async () => {
        const [{ makeProject }, { saveSandboxProjects }] = await Promise.all([
          import("/src/components/Utilities/codePlaygroundHelpers.ts"),
          import("/src/components/Utilities/codePlaygroundStorage.ts")
        ]);
        await saveSandboxProjects(Array.from({ length: 100 }, (_, n) => makeProject("Python sample " + n, "python")));
      });
      await page.goto(base + "/#/home/library");
      await page.reload();
      await page.getByRole("heading", { name: "Library", exact: true }).waitFor();
      await page.getByRole("button", { name: /Open Python sample/ }).first().waitFor();
      const start = Date.now();
      await page.getByRole("searchbox", { name: "Search projects" }).fill("Python sample 99");
      await page.getByRole("button", { name: "Open Python sample 99", exact: true }).waitFor();
      samples[0].search100Ms = Date.now() - start;
    }
    await context.close();
  }
  const result = { environment: "Local Vite development server, Chromium, cold browser contexts; synthetic 100 Python projects", samples };
  await writeFile("docs/quality/evidence/homepage-launch/performance.json", JSON.stringify(result, null, 2) + "\n");
  console.log(result);
} finally { await browser.close(); }
