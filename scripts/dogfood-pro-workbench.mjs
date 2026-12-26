// Replay bounded, local repository samples in isolated browser storage.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
const [base, ...repos] = process.argv.slice(2);
if (!base || !repos.length) throw new Error("Provide URL and Name=/path arguments.");
const browser = await chromium.launch();
try {
  for (const spec of repos) {
    const split = spec.indexOf("="), name = spec.slice(0, split), root = spec.slice(split + 1);
    const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 20_000_000 }).trim();
    const tracked = git("ls-files").split("\n").filter(p => /\.(tsx?|jsx?|py|rs|go|css|html|json|md)$/i.test(p));
    const candidates = tracked.filter(p => /\.(tsx?|jsx?|py)$/i.test(p));
    const targets = candidates.slice(0, 3);
    if (targets.length < 3) throw new Error(name + ": insufficient source files");
    const files = []; let bytes = 0;
    for (const p of [...new Set([...targets, ...tracked])]) {
      try {
        const full = path.join(root, p);
        if (!statSync(full).isFile() || statSync(full).size > 80_000) continue;
        const content = readFileSync(full, "utf8");
        if (content.includes("\0") || bytes + content.length > 1_200_000) continue;
        bytes += content.length;
        files.push({ id: "f" + files.length, name: p, lang: p.endsWith(".html") ? "html" : p.endsWith(".css") ? "css" : "js", content });
      } catch { /* Missing tracked files are excluded. */ }
      if (files.length >= 120) break;
    }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(project => {
      if (window.top !== window || localStorage.getItem("pro-dogfood-seed")) return;
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([project]));
      localStorage.setItem("pro-dogfood-seed", "1");
      window.addEventListener("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") window.__quickStart = performance.now();
      }, true);
    }, { id: "pro-dogfood", name, files, packages: [] });
    await page.goto(base + "/#/studio/pro-dogfood");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const quick = page.getByRole("dialog", { name: "Open file" });
    const times = [];
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Control+p");
      await quick.waitFor();
      times.push(await page.evaluate(() => performance.now() - window.__quickStart));
      await quick.getByRole("searchbox").fill(targets[i % targets.length]);
      await page.keyboard.press("Enter");
      await page.locator(".cp-editor-pane .cm-content").first().waitFor();
    }
    await page.getByRole("button", { name: "Split editor right" }).first().click();
    await page.locator(".cp-editor-pane").nth(1).waitFor();
    await page.keyboard.press("Control+p");
    await quick.getByRole("searchbox").fill("@");
    await page.waitForTimeout(1000);
    const symbols = await quick.getByRole("option").count();
    await page.keyboard.press("Escape");
    const target = targets[0];
    await page.keyboard.press("Control+p");
    await quick.getByRole("searchbox").fill(target);
    await page.keyboard.press("Enter");
    const editor = page.getByRole("textbox", { name: "Code editor " + target }).first();
    await editor.click();
    await page.keyboard.press("Control+End");
    const marker = "runium dogfood edit";
    await page.keyboard.insertText("\n" + (target.endsWith(".py") ? "# " : "// ") + marker);
    await editor.getByText(marker, { exact: false }).waitFor();
    await page.waitForTimeout(1500);
    await page.reload();
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await page.locator(".cp-editor-pane .cm-content").first().waitFor();
    await page.keyboard.press("Control+p");
    await quick.getByRole("searchbox").fill(target);
    await page.keyboard.press("Enter");
    await page.getByRole("textbox", { name: "Code editor " + target }).first().getByText(marker, { exact: false }).waitFor();
    console.log(JSON.stringify({ name, commit: git("rev-parse", "--short", "HEAD"), tracked: tracked.length,
      seeded: files.length, bytes, targets, symbols, editRestored: true, restoredGroups: await page.locator(".cp-editor-pane").count(),
      quickOpenMs: times.map(Math.round).sort((a,b) => a-b) }));
    await page.close();
  }
} finally { await browser.close(); }
