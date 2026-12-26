import { test, expect } from "@playwright/test";
import { chooseRuniumOption } from "./helpers/runiumSelect";

for (const fixture of [
  { name: "Reading list", heading: "Reading list", action: "Add book" },
  { name: "Weather board", heading: "Weather board", action: "Refresh" },
  { name: "Task tracker", heading: "Task tracker", action: "Complete" },
]) {
  test("fresh workspace replay: " + fixture.name, async ({ page }, testInfo) => {
    const start = Date.now();
    await page.goto("/#/home/library");
    await page.getByRole("button", { name: "New project", exact: true }).first().click();
    await page.getByLabel("Project name").fill(fixture.name);
    await page.getByRole("button", { name: "Create project", exact: true }).click();
    await expect(page).toHaveURL(/#\/studio\//);
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    await page.getByRole("textbox", { name: "Code editor index.html" }).fill(
      `<main><h1>${fixture.heading}</h1><button id="action">${fixture.action}</button><output id="count">0</output></main><script src="script.js"></script><link rel="stylesheet" href="style.css">`
    );
    const picker = page.getByRole("combobox", { name: "Select file for panel 1" });
    await picker.waitFor();
    const selectFile = async (name: string) => {
      if (!(await page.getByRole("textbox", { name: "Code editor " + name }).isVisible()))
        await chooseRuniumOption(page, picker, name);
    };
    await selectFile("style.css");
    await page.getByRole("textbox", { name: "Code editor style.css" }).fill("main { max-width: 40rem; margin: auto; font: 1rem system-ui; }");
    await selectFile("script.js");
    await page.getByRole("textbox", { name: "Code editor script.js" }).fill(
      "document.querySelector('#action').onclick = () => { document.querySelector('#count').textContent = '1'; };"
    );
    await selectFile("index.html");
    await page.getByRole("button", { name: "Run", exact: true }).click();
    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    await expect(preview.getByRole("heading", { name: fixture.heading })).toBeVisible();
    const firstPreviewMs = Date.now() - start;
    await preview.getByRole("button", { name: fixture.action }).click();
    await expect(preview.locator("output")).toHaveText("1");
    await page.keyboard.press("ControlOrMeta+s");
    await page.getByRole("link", { name: "Runium", exact: true }).click();
    await page.getByRole("button", { name: "Open " + fixture.name }).click();
    await expect(page.getByRole("button", { name: "Simple Dev", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    const reopenedPicker = page.getByRole("combobox", { name: "Select file for panel 1" });
    await reopenedPicker.waitFor();
    if (!(await page.getByRole("textbox", { name: "Code editor index.html" }).isVisible()))
      await chooseRuniumOption(page, reopenedPicker, "index.html");
    await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText(fixture.heading);
    await page.getByRole("link", { name: "Runium", exact: true }).click();
    await page.getByRole("button", { name: "Actions for " + fixture.name }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export source ZIP" }).click();
    expect((await download).suggestedFilename()).toMatch(/\.zip$/);
    await testInfo.attach("workflow-timing", { body: JSON.stringify({ firstPreviewMs, totalMs: Date.now() - start }), contentType: "application/json" });
  });
}
