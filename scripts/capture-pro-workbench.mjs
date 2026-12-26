// Capture comparable workbench surfaces from a running local build.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error("Usage: node scripts/capture-pro-workbench.mjs URL OUTPUT");
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    await page.addInitScript(theme => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" })), theme);
    await page.goto(base + "/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await page.getByRole("tree", { name: "Project files" }).waitFor();
    const shot = async name => { await page.waitForTimeout(300); await page.screenshot({ path: output + "/" + theme + "-" + name + ".png" }); };
    await shot("default");
    await page.keyboard.press("Control+p");
    await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill("css");
    await shot("quick-open"); await page.keyboard.press("Escape");
    await page.keyboard.press("Control+Shift+p");
    await page.getByRole("dialog", { name: "Command palette" }).getByRole("searchbox").fill("format");
    await shot("commands"); await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Split editor right" }).first().click();
    await shot("split");
    await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search all project files" }).fill("Counter");
    await page.getByRole("button", { name: /Line 2/ }).click();
    await shot("search");
    await page.getByText("Replace", { exact: true }).click();
    await page.getByRole("textbox", { name: "Replace with" }).fill("sample");
    await page.getByRole("button", { name: "Review replacements" }).click();
    await page.locator(".cp-replace-review").waitFor();
    await page.locator(".cp-replace-review details summary").first().click();
    await shot("diff");
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    for (const [name, title] of [["git","Local Git"],["change-review","Change Review"],["problems","Problems"],["tests","Tests"],["terminal","Terminal"],["debug","JS Step Debugger"],["settings","Project Settings"]]) {
      const tab = page.locator(".dv-tab").filter({ hasText: new RegExp("^" + title + "$") });
      if (await tab.count() && await tab.first().isVisible()) await tab.first().click();
      else {
        await page.getByRole("button", { name: "Add panel", exact: true }).first().click();
        const button = page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: new RegExp("^" + title + "\\b") });
        if (!await button.count()) { await page.keyboard.press("Escape"); console.log("Unavailable:", title); continue; }
        await button.click();
      }
      const panel = page.locator('.ly-workbench-panel-content[data-workbench-panel-type="' + (name === "debug" ? "step-debugger" : name === "tests" ? "tests" : name === "change-review" ? "diff-review" : name) + '"]');
      await shot(name);
    }
    await page.close();
  }
} finally { await browser.close(); }
