import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { dirname } from "node:path";

const base = process.env.HOME_URL || "http://127.0.0.1:5271";
const repetitions = Number(process.env.BENCH_REPETITIONS || 3);
const counts = process.env.BENCH_COUNTS ? process.env.BENCH_COUNTS.split(",").map(Number) : [0, 1, 5, 20, 50, 100, 250, 500, 1000];
const output = process.env.BENCH_OUTPUT || "docs/project-lifecycle/benchmark.json";
const browser = await chromium.launch();
const results = [];
async function showFilters(page) {
  if (!await page.getByLabel("Filter technology").isVisible()) {
    await page.locator("details").filter({ has: page.getByLabel("Filter technology") }).locator(":scope > summary").click();
  }
}
async function timed(run) { const start = performance.now(); await run(); return Math.round(performance.now() - start); }
function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted[Math.floor((sorted.length - 1) / 2)], p95: sorted[Math.ceil(sorted.length * .95) - 1], samples: sorted };
}
try {
  for (const count of counts) {
    console.log("Benchmarking", count, "projects");
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + "/#/home/library");
    await page.getByRole("heading", { name: "Library", exact: true }).waitFor();
    if (count) {
      // Exercise the supported backup importer in a disposable browser profile.
      const projects = Array.from({ length: count }, (_, i) => ({
        id: "bench-" + i, name: "Project " + String(i).padStart(4, "0") + (i % 7 === 0 ? " café" : ""),
        packages: i % 3 === 0 ? ["react"] : [],
        files: [{ id: "f" + i, name: i % 5 === 0 ? "index.html" : "src/App.tsx", lang: i % 5 === 0 ? "html" : "js", content: "<h1>Fixture</h1>" }]
      }));
      const library = { projects: Object.fromEntries(projects.map((p, i) => [p.id, {
        description: "fixture", tags: ["demo"], collection: i % 2 ? "Work" : "", favorite: i % 4 === 0,
        archived: false, deleted: false, created: 1700000000000 + i, modified: 1700000000000 + i, opened: 1700000000000 + i
      }])), collections: ["Work"] };
      const backup = Buffer.from(JSON.stringify({ format: "runium-workspace", version: 1, createdAt: new Date().toISOString(), projects, library }));
      await page.getByRole("button", { name: "Import", exact: true }).click();
      const chooser = page.waitForEvent("filechooser");
      await page.getByRole("button", { name: /Project backup/ }).click();
      await (await chooser).setFiles({ name: "benchmark.runium.json", mimeType: "application/json", buffer: backup });
      await page.getByRole("dialog").getByRole("button", { name: "Import", exact: true }).click();
      await page.getByText(new RegExp(`^${count} projects?$`)).waitFor({ timeout: 120_000 });
    }
    const timings = { home: [], library: [], search: [], sort: [], filter: [], layout: [], folder: [], menu: [], scroll: [] };
    for (let i = 0; i < repetitions; i++) {
      timings.home.push(await timed(async () => { await page.goto(base + "/#/home/overview"); await page.getByRole("button", { name: "Library", exact: true }).waitFor();
        const invitation = page.getByRole("dialog", { name: "Welcome to Runium" });
        if (await invitation.isVisible()) await invitation.getByRole("button", { name: "Continue locally" }).click(); }));
      timings.library.push(await timed(async () => { await page.getByRole("button", { name: "Library", exact: true }).click(); await page.getByRole("heading", { name: "Library", exact: true }).waitFor(); if (count) await page.locator(".home-card").first().waitFor(); }));
      const search = page.getByRole("searchbox", { name: "Search projects" });
      timings.search.push(await timed(async () => { await search.fill("Project 000"); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve))); }));
      await search.fill("");
      timings.sort.push(await timed(() => page.getByLabel("Sort projects").selectOption("name")));
      await showFilters(page);
      timings.filter.push(await timed(() => page.getByLabel("Filter technology").selectOption({ index: count ? 1 : 0 })));
      await page.getByLabel("Filter technology").selectOption("");
      timings.layout.push(await timed(() => page.getByRole("button", { name: "List view" }).click()));
      await showFilters(page);
      timings.folder.push(await timed(() => page.getByLabel("Filter folder").selectOption(count ? "Work" : "")));
      await page.getByLabel("Filter folder").selectOption("");
      await page.getByRole("button", { name: "Grid view" }).click();
      if (count) {
        timings.menu.push(await timed(async () => { await page.getByRole("button", { name: /^Actions for Project / }).first().click(); await page.getByRole("group", { name: /^Actions for Project / }).waitFor(); }));
        await page.keyboard.press("Escape");
      }
      timings.scroll.push(await timed(async () => { await page.mouse.move(1000, 700); await page.mouse.wheel(0, 1400); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve))); }));
    }
    const memory = await page.evaluate(async () => ({
      heapBytes: performance.memory?.usedJSHeapSize ?? null,
      storage: await navigator.storage.estimate()
    }));
    results.push({ count, timings: Object.fromEntries(Object.entries(timings).map(([key, value]) => [key, summary(value)])),
      renderedCards: await page.locator(".home-card").count(), memory });
    await context.close();
  }
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({ method: "Disposable Chromium profiles, 1440x900, milliseconds including Playwright overhead. Heap and storage are Chromium estimates.", repetitions, results }, null, 2) + "\n");
} finally { await browser.close(); }
