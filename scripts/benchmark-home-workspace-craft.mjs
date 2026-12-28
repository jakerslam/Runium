import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const results = [];
for (const [phase, base] of [["before", "http://127.0.0.1:5631"], ["after", "http://127.0.0.1:5632"]]) for (const count of [0, 1, 10, 50, 300]) for (let run = 1; run <= 3; run++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(count => {
    if (localStorage.getItem("home-benchmark")) return;
    const projects = Array.from({ length: count }, (_, i) => ({
      id: "bench-" + i, name: "Project " + String(i).padStart(3, "0"), packages: [],
      files: [{ id: "file-" + i, name: "main.py", lang: "js", content: "print('Hello')" }],
    }));
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
    localStorage.setItem("home-benchmark", "1");
  }, count);
  const page = await context.newPage();
  const start = Date.now();
  await page.goto(base + "/#/home/library");
  await page.getByRole("heading", { name: count ? "Library" : "Your library is empty", exact: true }).waitFor();
  if (count) await page.getByRole("button", { name: /^Open Project / }).first().waitFor();
  else await page.getByRole("heading", { name: "Your library is empty" }).waitFor();
  const readyMs = Date.now() - start;
  const renderedCards = await page.locator(".home-card").count();
  let searchMs = null;
  if (count) {
    const before = Date.now();
    await page.getByRole("searchbox", { name: "Search projects" }).fill("Project 000");
    await page.getByRole("button", { name: "Open Project 000" }).waitFor();
    searchMs = Date.now() - before;
  }
  results.push({ phase, count, run, readyMs, renderedCards, searchMs });
  await context.close();
}
await browser.close();
await writeFile("docs/quality/evidence/home-workspace-craftsmanship/library-benchmark.json", JSON.stringify(results, null, 2) + "\n");
console.log(results);
