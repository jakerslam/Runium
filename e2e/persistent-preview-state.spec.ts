import { expect, test } from "@playwright/test";
import { acceptRuniumDialog, chooseRuniumOption } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction, chooseProjectTemplate } from "./helpers/projectMenu";

test("app state stored in localStorage survives preview and Runium reloads", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace?workspace=playground");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Persistent app state dogfood");
  await chooseProjectTemplate(page, "Blank HTML / CSS / JavaScript");

  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor index.html" }).fill(`<main>
  <h1>Saved count: <output id="count"></output></h1>
  <button id="increment">Increment</button>
</main>`);
  await page.getByRole("button", { name: "Select file for panel 1" }).click();
  await page.getByRole("menuitem", { name: "script.js" }).click();
  await page.locator("[data-simple-panel-id]").first().getByRole("textbox", { name: "Code editor script.js" }).fill(`const count = document.querySelector("#count");
let value = Number(localStorage.getItem("count") ?? 0);
count.textContent = String(value);
document.querySelector("#increment").addEventListener("click", () => {
  value++;
  localStorage.setItem("count", String(value));
  count.textContent = String(value);
});`);
  await page.getByRole("button", { name: "Run", exact: true }).click();

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await page.screenshot({ path: "test-results/persistent-preview-state-initial.png", fullPage: true });
  await expect(preview.getByText("Saved count: 0")).toBeVisible();
  await preview.getByRole("button", { name: "Increment" }).click();
  await expect(preview.getByText("Saved count: 1")).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter(key => key?.startsWith("runium.preview")).length)).toBe(1);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.waitForTimeout(1000);
  await expect(preview.getByText("Saved count: 1")).toBeVisible();
  await page.reload();
  const reloadedPreview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(reloadedPreview.getByText("Saved count: 1")).toBeVisible();
});
