import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

test("repeated library duplication gives projects distinct names", async ({ page }) => {
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name").fill("Site");
  await page.getByRole("button", { name: "Create project", exact: true }).last().click();
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  for (const name of ["Site (Copy)", "Site (Copy 2)"]) {
    await page.getByRole("button", { name: "Actions for Site", exact: true }).click();
    await page.getByRole("button", { name: "Duplicate", exact: true }).click();
    await expect(page.getByRole("button", { name: "Open " + name, exact: true })).toBeVisible();
  }
  await page.reload();
  await dismissHomeInvitation(page);
  await expect(page.getByRole("button", { name: "Open Site (Copy 2)", exact: true })).toBeVisible();
});
