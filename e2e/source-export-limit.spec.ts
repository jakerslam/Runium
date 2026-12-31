import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

test("oversized source export explains the limit and preserves the project", async ({ page }) => {
  test.setTimeout(120_000);
  const files: Record<string, Uint8Array> = { "index.html": strToU8("<h1>Keep this project</h1>") };
  for (let i = 0; i < 2000; i++) files[`docs/file-${i}.txt`] = strToU8("Fixture " + i);
  const archive = zipSync(files);
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "large-export-fixture.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const project = page.getByRole("combobox", { name: "Select project" });
  await expect(project).toContainText("large-export-fixture", { timeout: 90000 });
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "Export", "Source ZIP");
  const alert = page.getByRole("dialog", { name: "Runium" });
  await expect(alert).toContainText("2,000 files");
  await expect(alert).toContainText("Your project remains unchanged");
  await alert.getByRole("button", { name: "OK" }).click();
  await expect(project).toContainText("large-export-fixture");
  await page.reload();
  await expect(project).toContainText("large-export-fixture", { timeout: 90000 });
});
