import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";

const base = process.env.HOME_URL || "http://127.0.0.1:5271";
const repetitions = Number(process.env.BENCH_REPETITIONS || 3);
const browser = await chromium.launch();
const results = [];
async function timed(run) { const start = performance.now(); await run(); return Math.round(performance.now() - start); }
function summary(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted[Math.floor((sorted.length - 1) / 2)], p95: sorted[Math.ceil(sorted.length * .95) - 1], samples: sorted };
}
try {
  for (const count of [0, 1, 5, 20, 50, 100, 250, 500, 1000]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto(base + "/#/home/library");
    await page.getByRole("heading", { name: "Library", exact: true }).waitFor();
    await page.evaluate(async count => {
      const projects = Array.from({ length: count }, (_, i) => ({
        id: "bench-" + i, name: "Project " + String(i).padStart(4, "0") + (i % 7 === 0 ? " café" : ""),
        packages: i % 3 === 0 ? ["react"] : [],
        files: [{ id: "f" + i, name: i % 5 === 0 ? "main.py" : "src/App.tsx", lang: "js", content: "<h1>Fixture</h1>" }]
      }));
      await new Promise((resolve, reject) => {
        const req = indexedDB.open("lycium-code-studio", 3);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result, tx = db.transaction("project-records", "readwrite");
          for (const p of projects) tx.objectStore("project-records").put(p);
          tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
        };
      });
      localStorage.setItem("runium:project-library:index:v1", JSON.stringify(projects.map(p => ({ ...p, files: p.files.map(f => ({ ...f, content: "" })) }))));
      localStorage.setItem("runium:library:metadata:v1", JSON.stringify({ projects: Object.fromEntries(projects.map((p, i) => [p.id, {
        description: "fixture", tags: ["demo"], collection: i % 2 ? "Work" : "", favorite: i % 4 === 0,
        archived: false, deleted: false, created: 1700000000000 + i, modified: 1700000000000 + i, opened: 1700000000000 + i
      }])), collections: ["Work"] }));
    }, count);
    await page.reload();
    const timings = { home: [], library: [], search: [], sort: [], filter: [], layout: [], folder: [], menu: [], scroll: [] };
    for (let i = 0; i < repetitions; i++) {
      timings.home.push(await timed(async () => { await page.goto(base + "/#/home/overview"); await page.getByRole("heading", { name: /Overview|Your workspace/ }).first().waitFor(); }));
      timings.library.push(await timed(async () => { await page.getByRole("button", { name: "Library", exact: true }).click(); await page.getByRole("heading", { name: "Library", exact: true }).waitFor(); if (count) await page.locator(".home-card").first().waitFor(); }));
      const search = page.getByRole("searchbox", { name: "Search projects" });
      timings.search.push(await timed(async () => { await search.fill("Project 000"); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve))); }));
      await search.fill("");
      timings.sort.push(await timed(() => page.getByLabel("Sort projects").selectOption("name")));
      timings.filter.push(await timed(() => page.getByLabel("Filter technology").selectOption({ index: count ? 1 : 0 })));
      await page.getByLabel("Filter technology").selectOption("");
      timings.layout.push(await timed(() => page.getByRole("button", { name: "List view" }).click()));
      timings.folder.push(await timed(() => page.getByLabel("Filter folder").selectOption("Work")));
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
      indexBytes: (localStorage.getItem("runium:project-library:index:v1") || "").length * 2,
      storage: await navigator.storage.estimate()
    }));
    results.push({ count, timings: Object.fromEntries(Object.entries(timings).map(([key, value]) => [key, summary(value)])),
      renderedCards: await page.locator(".home-card").count(), memory });
    await context.close();
  }
  await mkdir("docs/project-lifecycle", { recursive: true });
  await writeFile("docs/project-lifecycle/benchmark.json", JSON.stringify({ method: "Disposable Chromium profiles, 1440x900, milliseconds including Playwright overhead. Heap and storage are Chromium estimates.", repetitions, results }, null, 2) + "\n");
} finally { await browser.close(); }
