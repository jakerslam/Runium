import { expect, test } from "@playwright/test";
test("configure and run a project workflow", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Workflows", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Development workflows" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Edit configuration" }).click();
  await dialog.getByRole("textbox", { name: "runium.workflows.json" }).fill(JSON.stringify({
    version: 1, workflows: { Validate: { steps: [{ type: "build" }, { type: "preview" }, { type: "preview-status" }] } }
  }));
  await dialog.getByRole("button", { name: "Save configuration" }).click();
  await dialog.getByRole("button", { name: "Run workflow" }).click();
  await expect(dialog.getByText("Validate · passed")).toBeVisible({ timeout: 30000 });
  await expect(dialog.getByText(/build · passed/)).toBeVisible();
  await dialog.getByRole("button", { name: "Close workflows" }).click();
});
