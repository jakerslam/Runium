import { expect, test } from "@playwright/test";

test("project snippets insert editable tab stops from the command palette", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Command palette" }).click();
  await page.getByPlaceholder(/command/i).fill("Project Snippets");
  await page.getByRole("option", { name: /Project Snippets/ }).click();
  await expect(page.getByRole("button", { name: "runium.snippets.json", exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "script.js", exact: true }).first().click();
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("log");
  await page.keyboard.press("Control+Space");
  await page.getByRole("option", { name: /log.*Log value/ }).click();
  await expect(editor).toContainText("console.log(value);");
  await page.keyboard.type("answer");
  await expect(editor).toContainText("console.log(answer);");
});
