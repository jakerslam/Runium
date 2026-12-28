import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

async function openGit(page: Page) {
  await expect(page.locator(".cm-content").first()).toBeVisible();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.isVisible() && await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  const toolbar = page.getByRole("toolbar", { name: "Workspace views" });
  const panel = page.getByRole("region", { name: "Local Git" });
  if (!await panel.isVisible()) await toolbar.getByRole("button", { name: "Git", exact: true }).click();
  await expect(panel).toBeVisible();
  return panel;
}

test("acknowledged commits survive immediate reload and native export", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    const original = IDBDatabase.prototype.transaction;
    const events: unknown[] = [];
    Object.assign(window, { gitDurabilityEvents: events });
    IDBDatabase.prototype.transaction = function (...args: Parameters<IDBDatabase["transaction"]>) {
      const transaction = original.apply(this, args);
      if (this.name.startsWith("lycium-git-")) {
        const entry = { db: this.name, mode: transaction.mode, start: performance.timeOrigin + performance.now(), end: 0, outcome: "" };
        events.push(entry);
        transaction.addEventListener("complete", () => { entry.end = performance.timeOrigin + performance.now(); entry.outcome = "complete"; });
        transaction.addEventListener("abort", () => { entry.end = performance.timeOrigin + performance.now(); entry.outcome = "abort"; });
      }
      return transaction;
    };
  });
  await page.goto("/workspace");
  const panel = await openGit(page);
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByText("Commit identity").click();
  await panel.getByLabel("Author").fill("Durability test");
  await panel.getByLabel("Email").fill("durability@example.invalid");
  await panel.getByLabel("Commit message").fill("Baseline");
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByText(/Committed [a-f0-9]{40}/)).toBeVisible();
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<!doctype html><html><body><h1>Budget updated</h1></body></html>");
  await panel.getByRole("button", { name: "Refresh working tree" }).first().click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByLabel("Commit message").fill("Budget update");
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByText(/Committed [a-f0-9]{40}/)).toBeVisible();
  const success = await page.evaluate(() => ({ at: performance.timeOrigin + performance.now(), events: (window as unknown as { gitDurabilityEvents: unknown[] }).gitDurabilityEvents }));
  await page.reload();
  const restored = await openGit(page);
  await expect(restored.getByRole("button", { name: /Show history|Initialize local repository/ })).toBeVisible();
  if (process.env.RUNIUM_GIT_BASELINE) {
    const state = await restored.innerText();
    writeFileSync(process.env.RUNIUM_GIT_BASELINE, JSON.stringify({ browser: await page.evaluate(() => navigator.userAgent), success, restored: state }, null, 2));
    return;
  }
  await restored.getByRole("button", { name: "Show history" }).click();
  await expect(restored).toContainText("Budget update");
  await expect(restored).toContainText("Baseline");
  await restored.getByLabel("More source control actions").click();
  const downloadPromise = page.waitForEvent("download");
  await restored.getByRole("button", { name: "Export local Git archive" }).click();
  const download = await downloadPromise;
  const directory = mkdtempSync(join(tmpdir(), "runium-native-git-"));
  try {
    const archive = join(directory, "repo.zip");
    await download.saveAs(archive);
    execFileSync("unzip", ["-q", archive, "-d", directory]);
    const git = (...args: string[]) => execFileSync("git", ["-C", directory, ...args], { encoding: "utf8" }).trim();
    expect(git("log", "--format=%s")).toContain("Budget update\nBaseline");
    expect(git("branch", "--show-current")).toBe("main");
    expect(git("show", "HEAD:index.html")).toContain("Budget updated");
    git("fsck", "--full");
    await testInfo.attach("durability-trace", { body: JSON.stringify({ success, head: git("rev-parse", "HEAD") }, null, 2), contentType: "application/json" });
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
