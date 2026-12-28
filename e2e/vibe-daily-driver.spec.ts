import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

// Opt in because this imports the entire tracked repository into browser storage.
test("daily driver imports, edits, navigates and restores the tracked Runium repository", async ({ page }, testInfo) => {
  test.skip(process.env.RUNIUM_DAILY_DRIVER !== "1", "Full repository browser replay is opt-in.");
  test.setTimeout(300_000);
  const directory = await mkdtemp(join(tmpdir(), "runium-daily-driver-"));
  const archive = join(directory, "runium.zip");
  const started = performance.now();
  let interactions = 0;
  const checkpoints: { name: string; interactions: number; elapsedMs: number }[] = [];
  const click = async (target: ReturnType<typeof page.getByRole>) => { await target.click(); interactions++; };
  const checkpoint = async (name: string) => {
    checkpoints.push({ name, interactions, elapsedMs: Math.round(performance.now() - started) });
    await page.screenshot({ path: testInfo.outputPath(name + ".png") });
  };
  try {
    execFileSync("git", ["archive", "--format=zip", "--output=" + archive, process.env.RUNIUM_DAILY_DRIVER_REVISION || "HEAD"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspace");
    await click(page.getByRole("button", { name: "Project Options" }));
    await clickProjectSubmenuAction(page, "New project", "Web project");
    interactions += 2;
    await acceptRuniumDialog(page, "Daily driver isolated replay");
    interactions += 2;
    await click(page.getByRole("button", { name: "Pro Dev", exact: true }));
    if (!await page.getByRole("button", { name: "Explorer actions" }).isVisible()) {
      await click(page.getByRole("button", { name: "Files", exact: true }));
    }
    await click(page.getByRole("button", { name: "Explorer actions" }));
    await click(page.getByRole("menuitem", { name: "Import ZIP", exact: true }));
    await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles(archive);
    interactions++;
    const compatibility = page.getByRole("dialog", { name: "Review import compatibility" });
    await expect(compatibility).toBeVisible({ timeout: 120_000 });
    await click(compatibility.getByRole("button", { name: /Import source files/ }));
    const conflict = page.getByRole("dialog", { name: "Resolve import conflict" });
    if (await conflict.isVisible() || await conflict.waitFor({ state: "visible", timeout: 120_000 }).then(() => true)) {
      await conflict.getByRole("checkbox", { name: "Apply this choice to all remaining conflicts" }).check(); interactions++;
      await click(conflict.getByRole("button", { name: /^Replace / }));
    }
    await expect(page.getByRole("tree", { name: "Project files" })).toBeVisible({ timeout: 120_000 });
    await page.keyboard.press("ControlOrMeta+p"); interactions++;
    const open = page.getByRole("dialog", { name: "Open file" });
    await open.getByRole("searchbox").fill("src/runtime/codeStudioDiff.ts"); interactions++;
    await open.getByRole("searchbox").press("Enter"); interactions++;
    const editor = page.getByRole("textbox", { name: "Code editor src/runtime/codeStudioDiff.ts" }).first();
    await expect(editor).toBeVisible({ timeout: 60_000 });
    await checkpoint("01-import-and-navigation");
    await editor.press("ControlOrMeta+End"); interactions++;
    await page.keyboard.insertText("\n// Daily driver isolated replay verification.\n"); interactions++;
    await expect(editor).toContainText("Daily driver isolated replay verification.");
    await checkpoint("02-source-edit");
    if (process.env.RUNIUM_DAILY_DRIVER_SESSION === "1") {
      const rail = page.getByRole("toolbar", { name: "Workspace views" });
      const openFile = async (name: string) => {
        await page.keyboard.press("ControlOrMeta+p"); interactions++;
        const search = open.getByRole("searchbox");
        await search.fill(name); interactions++;
        await search.press("Enter"); interactions++;
        await expect(page.getByRole("textbox", { name: "Code editor " + name }).first()).toBeVisible();
      };
      await click(page.getByRole("button", { name: "Split editor right" }).first());
      for (let cycle = 0; cycle < 4; cycle++) {
        await openFile("src/runtime/proWorkbenchNavigation.ts");
        await openFile("src/runtime/codeStudioDiff.ts");
        await click(rail.getByRole("button", { name: "Search", exact: true }));
        const search = page.getByRole("searchbox", { name: "Search all project files" });
        await search.fill("workbenchMatch"); interactions++;
        await expect(page.getByRole("button", { name: /Line .*workbenchMatch/ }).first()).toBeVisible();
        await click(rail.getByRole("button", { name: "Git", exact: true }));
        await expect(page.getByRole("region", { name: "Local Git" })).toBeVisible();
        await click(page.getByRole("button", { name: "Vibe Code", exact: true }));
        await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
        await click(page.getByRole("button", { name: "Pro Dev", exact: true }));
        await checkpoint("session-cycle-" + (cycle + 1));
      }
      await openFile("src/runtime/codeStudioDiff.ts");
    }
    // Reload only after the workspace confirms the asynchronous local save.
    await expect(page.locator('[data-save-state="saved"]')).toBeVisible({ timeout: 120_000 });
    await page.reload();
    await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press("ControlOrMeta+p"); interactions++;
    await open.getByRole("searchbox").fill("src/runtime/codeStudioDiff.ts"); interactions++;
    await open.getByRole("searchbox").press("Enter"); interactions++;
    await editor.click(); interactions++;
    await page.keyboard.press("ControlOrMeta+End"); interactions++;
    await expect(editor).toContainText("Daily driver isolated replay verification.", { timeout: 60_000 });
    await checkpoint("03-restored");
  } finally {
    await writeFile(testInfo.outputPath("daily-driver-metrics.json"), JSON.stringify({
      scope: "UI actions counted individually where instrumented; optional session cycles cover split editing, navigation, search, Git inspection and view switching. No remote Git or model calls.",
      checkpoints,
    }, null, 2));
    await rm(directory, { recursive: true, force: true });
  }
});
