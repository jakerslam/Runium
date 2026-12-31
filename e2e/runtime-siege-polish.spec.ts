import { expect, test } from "@playwright/test";
import { openSimpleFile } from "./helpers/simpleFile";

test("Simple Dev explains a failed preview and opens its console", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await openSimpleFile(page, "index.html");
  await page.getByRole("textbox", { name: "Code editor index.html", exact: true })
    .fill('<!doctype html><script type="module" src="./missing.ts"></script>');
  await page.keyboard.press("ControlOrMeta+s");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const alert = page.getByRole("alert").filter({ hasText: "Preview could not update" });
  await expect(alert).toBeVisible({ timeout: 30_000 });
  await expect(alert).toContainText(/missing/i);
  await alert.getByRole("button", { name: "Console" }).click();
  await expect(page.getByRole("button", { name: "Console", exact: true }).last()).toHaveAttribute("aria-expanded", "true");
  await alert.getByRole("button", { name: "Dismiss preview error" }).click();
  await expect(alert).toHaveCount(0);
});

test("Simple Dev provides touch-sized surface controls", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    const files = page.getByRole("button", { name: "Files", exact: true });
    expect((await files.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (const name of ["Editor", "Preview", "Split", "Console"]) {
      const button = page.locator(".cs-mobile-surfaces").getByRole("button", { name, exact: true });
      await expect(button).toBeVisible();
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  } finally {
    await context.close();
  }
});
