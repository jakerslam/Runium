import { ensureActivityOpen } from "./helpers/activity";
import { expect, test } from "@playwright/test";

test("edits persist without Save across views and reload", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
  const editor = page.getByRole("textbox", { name: "Code editor index.html" }).first();
  await editor.fill("<h1>Saved without a button</h1>");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("Saved without a button");
});

test("automatic formatting can be disabled while local saving stays active", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("dialog", { name: "Project Settings" });
  const formatting = settings.getByLabel("Automatic formatting");
  await expect(formatting).toBeChecked();
  await formatting.uncheck();
  await settings.getByRole("button", { name: "Close settings" }).click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor script.js" }).first();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("const answer=42");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.waitForTimeout(2100);
  await expect(editor).toContainText("const answer=42");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
});

test("a failed local write keeps source available and can be retried", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.evaluate(() => {
    const original = IDBDatabase.prototype.transaction;
    let fail = true;
    IDBDatabase.prototype.transaction = function (...args: Parameters<typeof original>) {
      if (args[1] === "readwrite" && fail) {
        fail = false;
        throw new DOMException("Test storage quota exceeded", "QuotaExceededError");
      }
      return original.apply(this, args);
    };
  });
  const editor = page.getByRole("textbox", { name: "Code editor index.html" }).first();
  await editor.fill("<h1>Recover this draft</h1>");
  await expect(page.getByRole("alert").filter({ hasText: "Test storage quota exceeded" })).toBeVisible();
  await expect(editor).toContainText("Recover this draft");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("Recover this draft");
});

test("idle formatting affects only the edited document and can be undone", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor script.js" }).first();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("const answer=42");
  await expect(editor).toContainText("const answer = 42;", { timeout: 15_000 });
  await editor.press("ControlOrMeta+z");
  await expect(editor).toContainText("const answer=42");
});

test("concurrent tabs require a choice before overwriting a draft", async ({ page, context }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  const other = await context.newPage();
  await other.goto("/workspace");
  await other.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(other.locator('[data-save-state="saved"]')).toBeVisible();
  // Hold the first tab's debounce so the second tab can commit independently.
  await page.evaluate(() => {
    const original = window.setTimeout;
    Object.assign(window, { restoreSaveTimers: () => { window.setTimeout = original; } });
    window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) =>
      original(handler, delay === 250 ? 10_000 : delay, ...args)) as typeof window.setTimeout;
  });
  await page.getByRole("textbox", { name: "Code editor index.html" }).first().fill("<h1>First draft</h1>");
  await other.getByRole("textbox", { name: "Code editor index.html" }).first().fill("<h1>Second draft</h1>");
  await other.keyboard.press("ControlOrMeta+s");
  // Wait for the competing write to finish before resolving the conflict.
  await expect(other.locator('[data-save-state="saved"]')).toBeVisible();
  await other.close();
  await expect(page.getByText("Conflict detected", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Review", exact: true }).click();
  // The held debounce is only needed to create the conflict. Restore timers
  // before resolving so the chosen draft can finish its normal save cycle.
  await page.evaluate(() => (window as Window & { restoreSaveTimers: () => void }).restoreSaveTimers());
  await page.getByRole("button", { name: "Keep this tab" }).click();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("First draft");
});

test("local saves do not wait for automatic history hashing", async ({ page }) => {
  await page.addInitScript(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    let release: () => void = () => {};
    const gate = new Promise<void>(resolve => { release = resolve; });
    Object.assign(window, { releaseHistoryHashing: release, historyHashStarted: false });
    crypto.subtle.digest = async (...args: Parameters<SubtleCrypto["digest"]>) => {
      Object.assign(window, { historyHashStarted: true });
      await gate;
      return digest(...args);
    };
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.waitForFunction(() => (window as unknown as { historyHashStarted: boolean }).historyHashStarted);
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" }).first();
  await editor.fill("<h1>Saved while history waits</h1>");
  await expect(page.locator('[data-save-state="saving"]')).toBeVisible();
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.evaluate(() => (window as unknown as { releaseHistoryHashing: () => void }).releaseHistoryHashing());
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" }).first()).toContainText("Saved while history waits");
});
