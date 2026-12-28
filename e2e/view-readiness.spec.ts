import { expect, test } from "@playwright/test";

test("keyboard focus prepares Vibe Code without switching views", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  const vibe = page.getByRole("button", { name: "Vibe Code", exact: true });
  const moduleResponse = page.waitForResponse(response =>
    /CodeStudioVibeWorkspace(?:[-.]|\?)/.test(response.url()) && response.ok());
  await vibe.focus();
  await moduleResponse;
  await expect(vibe).toHaveAttribute("aria-pressed", "false");
  await vibe.press("Enter");
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
  await expect(vibe).toHaveAttribute("aria-pressed", "true");
});
