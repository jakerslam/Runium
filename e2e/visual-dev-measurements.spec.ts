import { expect, test } from "@playwright/test";

test("selected elements show CSS-pixel distance guides across canvas zoom", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  const heading = canvas.getByRole("heading", { name: "Counter" });
  const button = canvas.locator("#inc");
  await heading.click({ timeout: 60000 });
  await button.click({ modifiers: ["Shift"] });
  await expect(workspace.getByText("2 selected", { exact: true })).toBeVisible();
  const labels = workspace.locator(".vd-measurement-label");
  await expect(labels.first()).toBeVisible();
  const before = await labels.allTextContents();
  await workspace.getByLabel("Canvas zoom").selectOption("1");
  await expect.poll(() => labels.allTextContents()).toEqual(before);
  await heading.click();
  await expect(labels).toHaveCount(0);
});
