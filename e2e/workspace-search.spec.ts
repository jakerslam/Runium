import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

test("workspace search supports keyboard navigation and restores focus", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "Search workspace" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Search workspace" });
  const search = dialog.getByRole("combobox", { name: "Search workspace" });
  await expect(dialog).toBeVisible();
  await expect(search).toBeFocused();
  await search.fill("Settings");
  await dialog.getByRole("button", { name: "Pages", exact: true }).click();
  await expect(search).toBeFocused();
  await expect(dialog.getByRole("option").first()).toContainText(/settings/i);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("workspace search explains empty results at narrow widths", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "Toggle navigation" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  const dialog = page.getByRole("dialog", { name: "Search workspace" });
  await dialog.getByRole("combobox", { name: "Search workspace" }).fill("no-matching-workspace-record-9281");
  await expect(dialog.getByRole("status")).toContainText("No matches");
  await dialog.getByRole("button", { name: "Close search" }).click();
  await expect(dialog).toBeHidden();
});

test("workspace search opens project creation and a specific setting", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "Search workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Search workspace" }).click();
  let dialog = page.getByRole("dialog", { name: "Search workspace" });
  await dialog.getByRole("combobox").fill("New project");
  await dialog.getByRole("button", { name: "Actions" }).click();
  await dialog.getByRole("option", { name: /New project/ }).click();
  await expect(page.getByRole("dialog", { name: "New project" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+k");
  dialog = page.getByRole("dialog", { name: "Search workspace" });
  await dialog.getByRole("combobox").fill("Editor theme");
  await dialog.getByRole("option", { name: /Editor theme/ }).click();
  await expect(page).toHaveURL(/#\/home\/settings\/preferences\/editor-theme$/);
  await expect(page.locator('[data-setting-id="editor-theme"] select')).toBeFocused();
});

test("workspace search leaves editor shortcuts alone", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "Search workspace" })).toBeVisible();
  await page.evaluate(() => {
    const editor = document.createElement("div");
    editor.className = "cm-editor";
    const input = document.createElement("textarea");
    input.setAttribute("aria-label", "Editor shortcut fixture");
    editor.append(input);
    document.body.append(editor);
  });
  await page.getByRole("textbox", { name: "Editor shortcut fixture" }).focus();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Search workspace" })).toBeHidden();
});

test("closing search restores the trigger focus", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  const trigger = page.getByRole("button", { name: "Search workspace" });
  await trigger.click();
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(trigger).toBeFocused();
});
