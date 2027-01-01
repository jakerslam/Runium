import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

test("runs a project with an unquoted classic script URL", async ({ page }) => {
  const archive = zipSync({
    "index.html": strToU8('<html><body><p id="result">Waiting</p><script data-src=ignored.js src=app.js defer></script></body></html>'),
    "app.js": strToU8('document.querySelector("#result").textContent = "Classic script ran";'),
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "classic-urls.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("classic-urls");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByText("Classic script ran")).toBeVisible({ timeout: 20000 });
});
