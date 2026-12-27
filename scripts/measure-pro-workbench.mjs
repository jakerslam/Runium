// UI latency includes Playwright round trips and rendering. Run on an idle machine.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error("Usage: node scripts/measure-pro-workbench.mjs URL OUTPUT.json");
const paths = execFileSync("git", ["ls-files", "src"], { encoding: "utf8" }).trim().split("\n");
const files = paths.filter(p => /\.(tsx?|css)$/.test(p)).flatMap(name => {
  try { return statSync(name).size < 12000 ? [{ name, content: readFileSync(name, "utf8") }] : []; } catch { return []; }
}).slice(0, 250);
files.unshift({ name: "index.html", content: "<main>Ready</main>" },
  { name: "script.js", content: "export const value = 1;\n" },
  { name: "styles.css", content: "body { margin: 0; }\n" });
const project = { id: "pro-measure", name: "Pro measurement", packages: [], files: files.map((f, i) => ({
  ...f, id: "f" + i, lang: f.name.endsWith(".html") ? "html" : f.name.endsWith(".css") ? "css" : "js",
})) };
const browser = await chromium.launch();
const results = {};
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(project => {
    if (window.top !== window || sessionStorage.getItem("pro-measure-seeded")) return;
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([project]));
    localStorage.setItem("lycium.code-studio.active-project.v1", project.id);
    localStorage.setItem("runium:view:" + project.id, "advanced");
    sessionStorage.setItem("pro-measure-seeded", "1");
  }, project);
  const measure = async (name, action) => {
    const start = performance.now(); await action();
    (results[name] ??= []).push(Math.round((performance.now() - start) * 10) / 10);
  };
  await measure("cold workspace", async () => {
    await page.goto(base + "/#/studio/pro-measure");
    await page.locator(".cm-content").first().waitFor();
  });
  const quick = async (key, query) => {
    await page.keyboard.press(key);
    const dialog = page.getByRole("dialog", { name: key.includes("Shift") ? "Command palette" : "Open file" });
    await dialog.getByRole("searchbox").fill(query);
    await dialog.waitFor();
  };
  await measure("cold quick open", () => quick("Control+p", "script.js"));
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: "Code editor script.js" }).first().waitFor();
  await measure("cold command palette", () => quick("Control+Shift+p", "format"));
  await page.keyboard.press("Escape");
  for (let i = 0; i < 12; i++) {
    await measure("warm quick open", () => quick("Control+p", "styles.css"));
    await measure("file opening", async () => {
      await page.keyboard.press("Enter");
      await page.getByRole("textbox", { name: "Code editor styles.css" }).first().waitFor();
    });
    await measure("warm command palette", () => quick("Control+Shift+p", "format"));
    await page.keyboard.press("Escape");
    await measure("tab switching", async () => {
      await page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "script.js", exact: true }).click();
      await page.getByRole("textbox", { name: "Code editor script.js" }).first().waitFor();
    });
  }
  await measure("typing 100 characters", async () => {
    await page.locator(".cm-content").first().click(); await page.keyboard.press("End");
    await page.keyboard.insertText(" ".repeat(100));
  });
  await page.keyboard.press("Control+z");
  await measure("symbol lookup", async () => {
    await quick("Control+p", "@value");
    await page.getByRole("dialog", { name: "Open file" }).getByRole("option").first().waitFor();
  });
  await page.keyboard.press("Escape");
  await measure("autosave", async () => {
    await page.locator(".cm-content").first().click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText("\n// autosave measurement");
    await page.waitForFunction(() => new Promise(resolve => {
      const request = indexedDB.open("lycium-code-studio");
      request.onerror = () => resolve(false);
      request.onsuccess = () => {
        const db = request.result;
        const read = db.transaction("project-file-content").objectStore("project-file-content").get(["pro-measure", "f1"]);
        read.onsuccess = () => { resolve(read.result?.content?.includes("autosave measurement") ?? false); db.close(); };
        read.onerror = () => { resolve(false); db.close(); };
      };
    }), null, { timeout: 15000 });
  });
  await page.keyboard.press("Control+z");
  await measure("explorer interaction", async () => {
    await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  });
  const sash = page.getByRole("separator", { name: "Resize workspace width" });
  if (await sash.isVisible()) await measure("resize keyboard", async () => { await sash.focus(); await page.keyboard.press("ArrowRight"); });
  await measure("diagnostics panel", async () => { await page.locator(".dv-tab").filter({ hasText: /^Problems$/ }).first().click(); });
  await measure("git panel activation", async () => { await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click(); await page.getByRole("region", { name: "Local Git" }).waitFor(); });
  results["page heap bytes"] = [await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0)];
  const summary = Object.fromEntries(Object.entries(results).map(([name, values]) => {
    const a = [...values].sort((x, y) => x - y);
    return [name, { samples: values.length, median: a[Math.floor((a.length - 1) / 2)], p95: a[Math.ceil(a.length * .95) - 1], worst: a.at(-1), values }];
  }));
  writeFileSync(output, JSON.stringify({ files: files.length, viewport: "1440x900", units: "ms except heap bytes", summary }, null, 2));
  console.log(JSON.stringify(summary));
} finally { await browser.close(); }
