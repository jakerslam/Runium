import { expect, test } from "@playwright/test";

test("Quick Open, command execution, history and pinned tabs work together", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.keyboard.press("Control+p");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await dialog.getByRole("searchbox").fill("styles.css");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await page.keyboard.press("Control+p");
  await dialog.getByRole("searchbox").fill("index.html");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
  await page.keyboard.press("Control+Shift+p");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox").fill("Go: Back");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "styles.css", exact: true }).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Pin tab" }).click();
  await page.getByRole("group", { name: "Open files" }).getByRole("button", { name: "styles.css", exact: true }).click({ button: "right" });
  await expect(page.getByRole("menuitem", { name: "Unpin tab" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+p");
  await dialog.getByRole("searchbox").fill(":2");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
});

test("Search filters, reviewed replacement, editor menu and settings work", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search all project files" });
  await search.fill("Counter");
  await page.getByText("Search filters", { exact: true }).click();
  await page.getByRole("textbox", { name: "Include paths" }).fill("*.html");
  await page.getByRole("checkbox", { name: "Whole word" }).check();
  await page.getByRole("button", { name: /Line 2/ }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await expect(editor).toContainText("Counter");
  await page.getByText("Replace", { exact: true }).click();
  await page.getByRole("textbox", { name: "Replace with" }).fill("Meter");
  await page.getByRole("button", { name: "Review replacements" }).click();
  await expect(page.getByRole("region", { name: "Review replacements" })).toBeVisible();
  await page.getByRole("button", { name: "Apply selected" }).click();
  await expect(editor).toContainText("Meter");
  await editor.locator(".cm-line").first().click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Editor actions" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.keyboard.press("Control+Shift+p");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox").fill("Project Settings");
  await page.keyboard.press("Enter");
  await page.getByRole("searchbox", { name: "Search settings" }).fill("font size");
  await expect(page.getByRole("combobox", { name: "Font size" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Preview debounce" })).toBeHidden();
});

test("Pro Dev keeps the editor and navigation usable across desktop sizes", async ({ page }) => {
  for (const [width, height] of [[1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const editor = page.locator(".cp-editor-pane .cm-content").first();
    await expect(editor).toBeVisible();
    const bounds = await editor.boundingBox();
    expect(bounds?.width).toBeGreaterThan(100);
    expect(bounds?.height).toBeGreaterThan(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.keyboard.press("Control+p");
    await expect(page.getByRole("dialog", { name: "Open file" })).toBeVisible();
    await page.keyboard.press("Escape");
  }
});
