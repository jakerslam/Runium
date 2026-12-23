import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch();
const results = [];
for (const count of [0, 1, 10, 50, 100, 500]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const base = process.env.HOME_URL || "http://127.0.0.1:5192";
  await page.goto(base + "/#/home/library");
  await page.getByRole("heading", { name: "Library" }).waitFor();
  await page.evaluate(async n => {
    const projects = Array.from({ length: n }, (_, i) => ({
      id: "bench-" + i, name: "Project " + String(i).padStart(3, "0"), packages: [],
      files: [{ id: "file-" + i, name: "index.html", lang: "html", content: "<h1>Project</h1>" }],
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
  }, count);
  let start = Date.now();
  await page.reload();
  await page.getByRole("heading", { name: "Library" }).waitFor();
  if (count) await page.getByRole("button", { name: "Open Project 000" }).waitFor();
  const renderMs = Date.now() - start;
  start = Date.now();
  await page.getByRole("searchbox", { name: "Search projects" }).fill("Project 00");
  await page.getByRole("searchbox", { name: "Search projects" }).evaluate(el => new Promise(r => requestAnimationFrame(() => r(el.value))));
  const searchMs = Date.now() - start;
  start = Date.now();
  await page.getByLabel("Sort projects").selectOption("name");
  const sortMs = Date.now() - start;
  await page.getByRole("searchbox", { name: "Search projects" }).fill("");
  start = Date.now();
  await page.getByRole("button", { name: "List view" }).click();
  const listMs = Date.now() - start;
  start = Date.now();
  await page.locator(".home-content").evaluate(el => { el.scrollTop = el.scrollHeight; });
  const scrollMs = Date.now() - start;
  const storage = await page.evaluate(async () => ({ indexBytes: (localStorage.getItem("runium:project-library:index:v1") || "").length * 2, ...(await navigator.storage.estimate()) }));
  let openMs;
  if (count) {
    start = Date.now();
    await page.getByRole("button", { name: "Open Project 000" }).click();
    await page.getByRole("button", { name: "Advanced Dev", exact: true }).waitFor();
    openMs = Date.now() - start;
  }
  results.push({ count, renderMs, searchMs, sortMs, listMs, scrollMs, openMs, ...storage });
  await page.close();
}
await browser.close();
await writeFile("docs/project-home/benchmark.json", JSON.stringify({ method: "Chromium local development server, 1440×900, wall-clock including Playwright overhead; one run per size. No thumbnails.", results }, null, 2) + "\n");
