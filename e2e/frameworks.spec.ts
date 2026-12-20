import { test, expect } from "@playwright/test";

for (const starter of ["Preact component counter", "Lit web component"]) {
  test(`${starter} runs an interactive starter through the project workflow`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "Templates", exact: true }).click();
    await page.getByRole("button", { name: new RegExp(starter) }).click();

    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    const counter = starter.startsWith("Lit")
      ? preview.locator("counter-card button")
      : preview.getByRole("button", { name: "Count: 0" });
    await expect(counter).toHaveText("Count: 0", { timeout: 20_000 });
    await counter.click();
    await expect(preview.getByText("Count: 1")).toBeVisible();
  });
}
