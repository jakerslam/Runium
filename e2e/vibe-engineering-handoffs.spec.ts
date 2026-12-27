import { expect, test, type Page } from "@playwright/test";

async function openProDev(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
}

async function expectDraftContext(page: Page, kind: string, path: string) {
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
  const context = page.getByLabel("Attached engineering context");
  await expect(context).toContainText(kind);
  await expect(context).toContainText(path);
  await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();
}

test("diagnostic handoff includes the reported source without submitting", async ({ page }) => {
  await openProDev(page);
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText('<img src="photo.png">');
  await page.getByText("Problems", { exact: true }).first().click();
  const panel = page.getByRole("region", { name: "Problems" });
  const warning = panel.getByRole("listitem").filter({ hasText: "missing an alt attribute" });
  await expect(warning).toBeVisible({ timeout: 30000 });
  await warning.hover();
  await panel.locator(".cp-problem-item").filter({ hasText: "missing an alt attribute" }).getByRole("button", { name: "Ask Vibe Code" }).click();
  await expectDraftContext(page, "diagnostic", "index.html");
});

test("architecture inspection hands off the inspected file and revision", async ({ page }) => {
  await openProDev(page);
  await page.keyboard.press("Control+Shift+p");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox").fill("Inspect Source Architecture");
  await palette.getByText("Go: Inspect Source Architecture").click();
  const dialog = page.getByRole("dialog", { name: "Architecture inspection" });
  await dialog.getByLabel("Source file").selectOption("script.js");
  await expect(dialog.getByText(/source files analyzed/)).toBeVisible({ timeout: 30000 });
  await dialog.getByRole("button", { name: "Ask Vibe Code about this architecture" }).click();
  await expectDraftContext(page, "architecture", "script.js");
  await expect(page.getByLabel("Attached engineering context")).toContainText("Source revision");
});

test("Git diff handoff includes the selected working file", async ({ page }) => {
  await openProDev(page);
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const git = page.getByRole("region", { name: "Local Git" });
  await git.getByRole("button", { name: "Initialize local repository" }).click();
  await git.getByRole("checkbox", { name: /^script[.]js/ }).check();
  await git.getByRole("button", { name: "Compare selected to HEAD" }).click();
  await git.getByRole("button", { name: "Ask Vibe Code about this diff" }).click();
  await expectDraftContext(page, "git", "script.js");
});

test("symbol references can be shared with the agent", async ({ page }) => {
  await openProDev(page);
  await page.keyboard.press("Control+p");
  const search = page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox");
  await search.fill("script.js");
  await page.keyboard.press("Enter");
  const editor = page.getByRole("textbox", { name: "Code editor script.js" });
  await editor.click();
  await editor.press("ControlOrMeta+Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Home");
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+F12");
  const locations = page.getByLabel("Symbol locations");
  await expect(locations.getByRole("button", { name: "Ask Vibe Code" }).first()).toBeVisible({ timeout: 30000 });
  await locations.getByRole("button", { name: "Ask Vibe Code" }).first().click();
  await expectDraftContext(page, "symbol", "script.js");
});
