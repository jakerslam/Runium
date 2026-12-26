import { expect, type Page } from "@playwright/test";

/** Open a source file using Simple Dev's shared FileView. */
export async function openSimpleFile(page: Page, name: string) {
  const editor = page.getByRole("textbox", { name: "Code editor " + name, exact: true });
  if (await editor.isVisible()) return;
  const files = page.getByRole("button", { name: "Files", exact: true });
  if (await files.getAttribute("aria-expanded") !== "true") await files.click();
  await page.locator(".cs-simple-fileview").getByRole("button", { name: name.split("/").at(-1)!, exact: true }).click();
  await expect(editor).toBeVisible();
}
