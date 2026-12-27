import { expect, test } from "@playwright/test";

test("keyboard file navigation, command focus and history work without pointer input", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const open = async (name: string) => {
    await page.keyboard.press("Control+p");
    const search = page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox");
    await expect(search).toBeFocused();
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Code editor " + name }).first()).toBeVisible();
  };
  await open("styles.css");
  await open("index.html");
  await page.keyboard.press("Control+Shift+p");
  const palette = page.getByRole("dialog", { name: "Command palette" }).getByRole("searchbox");
  await expect(palette).toBeFocused();
  await page.keyboard.type("Go: Back");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" }).first()).toBeVisible();
  await page.keyboard.press("Control+Shift+p");
  await page.keyboard.type("Toggle Editor Focus");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Exit editor focus" })).toBeVisible();
  await page.keyboard.press("Control+Shift+p");
  await page.keyboard.type("Toggle Editor Focus");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Exit editor focus" })).toBeHidden();
});

test("source handoff preserves an existing draft and requires explicit sending", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const composer = page.getByRole("textbox", { name: "Message Runium" });
  await composer.fill("Keep this draft");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.locator(".cm-content").first();
  await editor.locator(".cm-line").first().click({ button: "right" });
  await page.getByRole("menuitem", { name: "Ask Vibe Code" }).click();
  await expect(composer).toHaveValue("Keep this draft");
  await expect(page.getByRole("button", { name: /Remove.*context/i }).or(page.locator(".rn-vibe-context-chip")).first()).toBeVisible();
});
