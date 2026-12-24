import { expect, test } from "@playwright/test";

test("file selection restores a closed editor after reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Workspace", exact: true }).first().click();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Close Editor", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await page.locator(".cp-explorer").getByRole("button", { name: "script.js", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor script.js" })).toBeVisible();
  await expect(page.locator(".cp-editor-pane .cm-content").first()).toContainText("increment");
  await expect(page.locator(".ly-workbench-sidebar-group [data-workbench-panel-type='editor']")).toHaveCount(0);
  await expect.poll(() => page.locator(".cp-editor-pane").first().evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThan(300);
});

test("panel catalog dismisses with Escape and restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await page.getByRole("link", { name: "Workspace", exact: true }).first().click();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Add panel", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Add a workspace panel" });
  await expect(dialog.getByRole("searchbox", { name: "Search panels" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("button", { name: "Vibe Code", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("panel catalog traps keyboard focus and can be reopened", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Workspace", exact: true }).first().click();
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Add panel", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Add a workspace panel" });
  await dialog.getByRole("searchbox").fill("Terminal");
  const last = dialog.getByRole("button", { name: /Terminal/ });
  await last.focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Close panel catalog" })).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Escape");
  await trigger.click();
  await expect(dialog.getByRole("searchbox")).toHaveValue("");
  await dialog.getByRole("button", { name: "Close panel catalog" }).click();
  await expect(dialog).toHaveCount(0);
});
