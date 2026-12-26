import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { lstat, readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { zipSync } from "fflate";
import { isSensitiveConfigPath, isExcludedByDefaultDir, IMPORT_LIMITS } from "../src/runtime/codeStudioImportPolicy.ts";

// Run against a local dev server with name=directory arguments. Each project gets
// a fresh browser profile. Only tracked regular files are included.
const browser = await chromium.launch();
const results = [];
try {
  for (const argument of process.argv.slice(2)) {
    const split = argument.indexOf("=");
    if (split < 1) throw new Error("Expected name=directory");
    const name = argument.slice(0, split);
    const directory = resolve(argument.slice(split + 1));
    const start = performance.now();
    const result = { name, interactions: 0, status: "incomplete" };
    results.push(result);
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: "block" });
    try {
      const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5294";
      const origin = new URL(base).origin;
      if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname)) throw new Error("Local server required");
      await context.route("**/*", route => {
        const url = route.request().url();
        return url.startsWith(origin + "/") || /^(data|blob):/.test(url) ? route.continue() : route.abort();
      });
      const paths = execFileSync("git", ["-C", directory, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).split("\0").filter(Boolean);
      const files = {};
      let bytes = 0;
      for (const path of paths) {
        if (isSensitiveConfigPath(path) || isExcludedByDefaultDir(path)) continue;
        const absolute = resolve(directory, path);
        const info = await lstat(absolute);
        if (!info.isFile()) continue;
        bytes += info.size;
        if (bytes > IMPORT_LIMITS.archiveSource.maxExpandedBytes || Object.keys(files).length >= IMPORT_LIMITS.archiveSource.maxSelectedFiles) {
          result.status = "exceeds-source-import-limits";
          break;
        }
        files[path] = new Uint8Array(await readFile(absolute));
      }
      if (result.status === "exceeds-source-import-limits") continue;
      const archive = Buffer.from(zipSync(files));
      result.files = Object.keys(files).length;
      result.bytes = bytes;
      result.archiveBytes = archive.length;
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const click = async locator => { await locator.click(); result.interactions++; };
      await page.goto(base + "/workspace");
      await click(page.getByRole("button", { name: "Project Options" }));
      await click(page.locator(".rn-project-submenu").filter({ hasText: "New project" }).locator("summary"));
      await click(page.getByRole("button", { name: "Web project", exact: true }));
      const dialog = page.getByRole("dialog").last();
      await dialog.getByRole("textbox", { name: "Value" }).fill("Local corpus " + name);
      result.interactions++;
      await click(dialog.getByRole("button").last());
      await click(page.getByRole("button", { name: "Pro Dev", exact: true }));
      const filesButton = page.getByRole("button", { name: "Files", exact: true });
      if (await filesButton.getAttribute("aria-pressed") !== "true") await click(filesButton);
      await click(page.getByRole("button", { name: "Explorer actions" }));
      await click(page.getByRole("menuitem", { name: "Import ZIP", exact: true }));
      await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({ name: "local-corpus.zip", mimeType: "application/zip", buffer: archive });
      result.interactions++;
      result.stage = "import review";
      const compatibility = page.getByRole("dialog", { name: "Review import compatibility" });
      await compatibility.waitFor({ state: "visible", timeout: 4000 }).catch(() => {});
      if (await compatibility.isVisible()) await click(compatibility.getByRole("button", { name: "Import source files" }));
      result.stage = "conflict review";
      const conflict = page.getByRole("dialog", { name: "Resolve import conflict" });
      await conflict.waitFor({ state: "visible", timeout: 2500 }).catch(() => {});
      if (await conflict.isVisible()) {
        const remaining = conflict.locator(".runium-dialog-apply input[type=checkbox]");
        if (await remaining.isVisible()) { await remaining.check(); result.interactions++; }
        await click(conflict.getByRole("button", { name: /Keep both .* files/ }));
      }
      const tree = page.getByRole("tree", { name: "Project files" });
      await tree.waitFor();
      result.stage = "verify imported file";
      const names = Object.keys(files);
      const sample = names.find(path => /\.(py|tsx|ts|jsx|js)$/.test(path) && !["script.js"].includes(path)
        && names.filter(other => basename(other) === basename(path)).length === 1);
      if (sample) {
        const expand = page.getByRole("button", { name: "Expand all", exact: true });
        if (await expand.isVisible()) await click(expand);
        const fileButton = tree.getByRole("button", { name: basename(sample), exact: true }).first();
        await fileButton.waitFor();
        await click(fileButton);
        result.stage = "edit and reload";
        const editor = page.getByRole("textbox", { name: "Code editor " + sample, exact: true });
        result.stage = "open editor";
        await editor.waitFor();
        await editor.press("ControlOrMeta+End");
        const marker = sample.endsWith(".py") ? "# Runium corpus replay" : "// Runium corpus replay";
        await page.keyboard.insertText("\n" + marker);
        result.interactions++;
        await editor.press("ControlOrMeta+s");
        result.interactions++;
        await page.getByText("Saved locally", { exact: true }).waitFor();
        result.stage = "reload workspace";
        await page.reload();
        const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
        if (await pro.getAttribute("aria-pressed") !== "true") await click(pro);
        const filesActivity = page.getByRole("button", { name: "Files", exact: true });
        if (await filesActivity.getAttribute("aria-pressed") !== "true") await click(filesActivity);
        const restoredTree = page.getByRole("tree", { name: "Project files" });
        const expandRestored = page.getByRole("button", { name: "Expand all", exact: true });
        if (await expandRestored.isVisible()) await click(expandRestored);
        result.stage = "restore editor";
        await click(restoredTree.getByRole("button", { name: basename(sample), exact: true }).first());
        result.stage = "verify saved edit";
        const restoredEditor = page.getByRole("textbox", { name: "Code editor " + sample, exact: true });
        await restoredEditor.press("ControlOrMeta+End");
        await restoredEditor.getByText(marker, { exact: false }).waitFor();
        result.editPersisted = true;
        delete result.stage;
      }
      result.treeItems = await tree.getByRole("treeitem").count();
      result.status = "imported";
      delete result.stage;
    } catch (error) {
      result.error = error instanceof Error ? error.name : "Error";
    } finally {
      result.elapsedMs = +(performance.now() - start).toFixed(2);
      await context.close();
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ scope: "Local UI source import and edit replay of tracked non-sensitive regular files; no execution or full project certification", results }, null, 2));
