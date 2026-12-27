import { openPlaygroundSettings } from "./helpers/projectMenu";
import { expect, test } from "@playwright/test";
import { chooseRuniumOption } from "./helpers/runiumSelect";
import { openProjectSubmenu } from "./helpers/projectMenu";

test("file Blocks transform a multifile project in order and survive reload", async ({ page }) => {
  await page.goto("/workspace?workspace=playground");

  const editors = page.locator(".cs-playground-editor .cm-content");
  const replace = async (index: number, source: string) => {
    await editors.nth(index).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(source);
  };
  await replace(0, '<div id="badge">pending</div><div class="card">card</div>');
  await replace(1, '$pad: 12px; .card { padding: calc($pad * 2); }');
  await replace(2, 'const result = 21 |> (% * 2); document.querySelector("#badge").textContent = `blocks:${result}`;');

  await openPlaygroundSettings(page);
  const settings = page.getByRole("region", { name: "Playground settings" });
  await settings.locator("summary").filter({ hasText: "File Blocks" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Block file"), "script.js");
  await chooseRuniumOption(page, settings.getByLabel("Babel plugins file Block choice"), "Pipeline Operator (|>)");
  await settings.getByRole("button", { name: "Add Babel plugins file Block" }).click();

  await chooseRuniumOption(page, settings.getByLabel("Block file"), "styles.css");
  await chooseRuniumOption(page, settings.getByLabel("Custom PostCSS plugins file Block choice"), "PostCSS Calc");
  await settings.getByRole("button", { name: "Add Custom PostCSS plugins file Block" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Custom PostCSS plugins file Block choice"), "PostCSS Simple Vars");
  await settings.getByRole("button", { name: "Add Custom PostCSS plugins file Block" }).click();
  await settings.getByRole("button", { name: "Move PostCSS Simple Vars up" }).click();
  const cards = settings.locator(".cs-plugin-settings").filter({ has: page.getByRole("heading", { name: "Blocks for styles.css" }) }).locator(".cs-plugin-card");
  await expect(cards.nth(0)).toContainText("PostCSS Simple Vars");
  await expect(cards.nth(1)).toContainText("PostCSS Calc");
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();

  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.locator("#badge")).toHaveText("blocks:42", { timeout: 15_000 });
  await expect(preview.locator(".card")).toHaveCSS("padding", "24px");
  await expect(editors.nth(1)).toContainText("$pad: 12px");
  await expect(editors.nth(2)).toContainText("|>");

  for (const path of ["other.css", "other.js"]) {
    const files = page.getByRole("button", { name: "Files", exact: true });
    if (await files.getAttribute("aria-expanded") !== "true") await files.click();
    await page.getByRole("button", { name: "New file", exact: true }).click();
    const input = page.locator(".cp-explorer-create-input");
    await input.fill(path);
    await input.press("Enter");
  }

  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await expect(preview.locator("#badge")).toHaveText("blocks:42", { timeout: 15_000 });
  await expect(preview.locator(".card")).toHaveCSS("padding", "24px");
  await openPlaygroundSettings(page);
  await settings.locator("summary").filter({ hasText: "File Blocks" }).click();
  await chooseRuniumOption(page, settings.getByLabel("Block file"), "styles.css");
  await expect(cards.nth(0)).toContainText("PostCSS Simple Vars");
  await expect(cards.nth(1)).toContainText("PostCSS Calc");
  await chooseRuniumOption(page, settings.getByLabel("Block file"), "script.js");
  await expect(settings.getByRole("checkbox", { name: "Enable Pipeline Operator (|>)" })).toBeChecked();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();

  await page.getByRole("button", { name: "Project Options" }).click();
  await openProjectSubmenu(page, "Export");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Compiled build", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  expect(await download.path()).toBeTruthy();
});
