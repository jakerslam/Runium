import { test, expect } from "@playwright/test";
import { chooseProjectTemplate } from "./helpers/projectMenu";

test("Solid starter compiles real signals and effects in the browser preview", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await chooseProjectTemplate(page, "Solid reactive counter");
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  const previewTitle = async () => {
    try {
      return await preview.locator("html").evaluate(element => element.ownerDocument.title);
    } catch {
      // The preview iframe can reload while the starter compiles. Keep polling for the effect title.
      return "";
    }
  };
  await expect(preview.getByRole("button", { name: "Count: 0" })).toBeVisible({ timeout: 20_000 });
  await expect.poll(previewTitle).toBe("Count 0");
  await preview.getByRole("button", { name: "Count: 0" }).click();
  await expect(preview.getByRole("button", { name: "Count: 1" })).toBeVisible();
  await expect.poll(previewTitle).toBe("Count 1");
});
