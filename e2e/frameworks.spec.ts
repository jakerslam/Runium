import { test, expect } from "@playwright/test";
import { chooseProjectTemplate } from "./helpers/projectMenu";

for (const starter of ["Preact component counter", "Lit web component"]) {
  test(`${starter} runs an interactive starter through the project workflow`, async ({ page }) => {
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await chooseProjectTemplate(page, starter);

    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    const counter = starter.startsWith("Lit")
      ? preview.locator("counter-card button")
      : preview.getByRole("button", { name: "Count: 0" });
    await expect(counter).toHaveText("Count: 0", { timeout: 20_000 });
    await counter.click();
    const incremented = starter.startsWith("Lit")
      ? preview.locator("counter-card button")
      : preview.getByRole("button", { name: "Count: 1" });
    await expect(incremented).toHaveText("Count: 1", { timeout: 20_000 });
  });
}
