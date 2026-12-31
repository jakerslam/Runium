import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

// The ZIP was exported from the visible editor during the mobile playtest.
for (const viewport of [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 844, height: 390 }
]) {
  test(`mobile expense tracker import and recovery ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    const chooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Import project" }).click();
    await (await chooserPromise).setFiles(resolve("docs/quality/evidence/mobile-dogfood/pocket-ledger.zip"));
    await expect(page.getByRole("button", { name: "Workspace layout:" })).toBeVisible();
    await page.getByRole("button", { name: /Workspace layout:/ }).click();
    await page.getByText("Split", { exact: true }).click();
    await page.getByRole("button", { name: "Run", exact: true }).click();
    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    await expect(preview.getByText("$0.00", { exact: true })).toBeVisible();
    const started = Date.now();
    await preview.getByLabel("Memo").fill("Train");
    await preview.getByLabel("Amount").fill("12.50");
    await preview.getByLabel("Category").selectOption("Travel");
    await preview.getByRole("button", { name: "Save transaction" }).click();
    await expect(preview.getByText("-$12.50", { exact: true })).toBeVisible();
    await preview.getByRole("button", { name: "Edit" }).click();
    await preview.getByLabel("Amount").fill("15");
    await preview.getByRole("button", { name: "Save transaction" }).click();
    await expect(preview.getByText("-$15.00", { exact: true })).toBeVisible();
    await page.reload();
    await expect(preview.getByText("Train · Travel · $15.00")).toBeAttached();
    await preview.getByRole("button", { name: "Delete" }).click();
    await expect(preview.getByText("$0.00", { exact: true })).toBeVisible();
    testInfo.annotations.push({ type: "measurement", description: `Transaction and reload replay: ${Date.now() - started} ms; automated browser time.` });
  });
}
