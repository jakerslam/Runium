import { test, expect } from "@playwright/test";

test("Project History snapshots, compares, restores, and preserves pre-restore recovery", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();

  const history = page.locator("section[aria-label='Project History']");
  await expect(history).toBeVisible();

  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Before edits");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await expect(history.getByText("Before edits", { exact: true }).first()).toBeVisible();

  // Edit the existing entry file through the visible editor.
  const editorTab = page.getByRole("tab", { name: "Editor", exact: true });
  await editorTab.click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("<h1>History acceptance edited</h1>");
  await expect(page.frameLocator("iframe").getByRole("heading", { name: "History acceptance edited" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  await expect(history.getByRole("textbox", { name: "New snapshot name" })).toBeVisible();
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("After edits");
  await history.getByRole("button", { name: "Save snapshot" }).click();
  await expect(history.getByText("After edits", { exact: true }).first()).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();
  const reloadedHistory = page.locator("section[aria-label='Project History']");
  const beforeEdits = reloadedHistory.locator("article").filter({ hasText: "Before edits" }).first();
  await expect(beforeEdits).toBeVisible();
  await beforeEdits.getByRole("button", { name: "Compare" }).click();
  await expect(beforeEdits.locator(".cp-snapshot-diff")).toContainText("Changed: index.html");

  const confirmationPromise = page.waitForEvent("dialog").then(async (confirmation) => {
    expect(confirmation.type()).toBe("confirm");
    expect(confirmation.message()).toContain("A recovery snapshot of the current project will be saved first.");
    await confirmation.accept();
  });
  await beforeEdits.getByRole("button", { name: "Preview and restore" }).click();
  await confirmationPromise;

  await editorTab.click();
  await expect(page.locator(".cm-content").first()).toContainText("Counter", { timeout: 20_000 });
  await page.getByRole("button", { name: "History", exact: true }).click();
  const restoredHistory = page.locator("section[aria-label='Project History']");
  await expect(restoredHistory.getByText("Before restoring Before edits", { exact: true })).toBeVisible();
  await expect(page.locator(".cm-content").first()).not.toContainText("History acceptance edited");
});
