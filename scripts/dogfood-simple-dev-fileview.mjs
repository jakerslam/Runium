// Local browser replay: node scripts/dogfood-simple-dev-fileview.mjs http://127.0.0.1:5367 Name=/path/to/repo ...
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const [base, ...repos] = process.argv.slice(2);
if (!base || !repos.length) throw new Error("Provide a local server URL and Name=/path arguments.");
const browser = await chromium.launch();
try {
  for (const spec of repos) {
    const split = spec.indexOf("=");
    if (split < 1) throw new Error("Expected Name=/path");
    const name = spec.slice(0, split), root = spec.slice(split + 1);
    const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 10_000_000 }).trim();
    const tracked = git("ls-files").split("\n").filter(p => /\.(py|tsx?|jsx?|rs|go|css|html|json|md)$/i.test(p));
    const groups = new Map();
    for (const p of tracked) {
      const ext = path.extname(p);
      if (!groups.has(ext)) groups.set(ext, []);
      groups.get(ext).push(p);
    }
    const group = [".py", ".tsx", ".ts", ".rs", ".go", ".js", ".css", ".md"]
      .map(ext => groups.get(ext) ?? []).find(files => files.length >= 3);
    if (!group) throw new Error(name + ": no comparable files");
    const targets = group.slice(0, 3);
    const files = [];
    let bytes = 0;
    for (const p of [...new Set([...targets, ...tracked])]) {
      const full = path.join(root, p);
      try {
        if (!statSync(full).isFile() || statSync(full).size > 80_000) continue;
        const content = readFileSync(full, "utf8");
        if (content.includes("\0") || bytes + content.length > 1_200_000) continue;
        bytes += content.length;
        const ext = path.extname(p).toLowerCase();
        files.push({ id: "f" + files.length, name: p, lang: ext === ".html" ? "html" : ext === ".css" ? "css" : "js", content });
      } catch { /* tracked file may be absent */ }
      if (files.length >= 120) break;
    }
    if (!targets.every(p => files.some(f => f.name === p))) throw new Error(name + ": targets unavailable");
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(project => {
      if (window.top !== window || localStorage.getItem("dogfood-seed")) return;
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([project]));
      localStorage.setItem("dogfood-seed", "1");
    }, { id: "dogfood", name, files, packages: [] });
    await page.goto(base + "/#/studio/dogfood");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await page.getByRole("button", { name: "Files", exact: true }).click();
    await page.getByTitle("Expand all folders").click();
    for (const target of targets) {
      const file = files.find(f => f.name === target);
      await page.locator(`[data-file-name-id="${file.id}"]`).click();
      await page.getByRole("button", { name: /^Select file for panel/ }).first().waitFor();
    }
    const count = await page.locator("[data-simple-panel-id]").count();
    if (count < 3) throw new Error(name + ": expected at least three panels");
    await page.reload();
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await page.locator("[data-simple-panel-id]").first().waitFor();
    const restored = await page.locator("[data-simple-panel-id]").count();
    if (restored !== count) throw new Error(name + ": panel count did not persist");
    console.log(JSON.stringify({ name, commit: git("rev-parse", "--short", "HEAD"), tracked: tracked.length, seeded: files.length, targets, panels: count, restored }));
    await page.close();
  }
} finally { await browser.close(); }
