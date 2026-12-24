import { expect, test } from "@playwright/test";

for (const width of [1440, 820]) {
  test(`Advanced Dev displays selected files at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
    const explorer = page.locator(".cp-explorer");
    const editor = page.locator(".cp-editor-pane .cm-content");
    await expect(editor).toBeVisible();
    for (const name of ["styles.css", "script.js", "index.html", "styles.css"]) {
      const row = explorer.getByRole("treeitem").filter({ has: page.getByRole("button", { name: `Change extension for ${name}` }) });
      await row.locator(".cp-file-label svg").first().click();
      await expect(page.getByRole("textbox", { name: `Code editor ${name}` })).toBeVisible();
      await expect(editor).not.toBeEmpty();
      await expect.poll(() => editor.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const viewport = element.closest(".cm-scroller")!.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && viewport.width > 0 && viewport.height > 0;
      })).toBe(true);
    }
    await page.reload();
    await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
    await expect(page.getByRole("textbox", { name: /Code editor (index.html|styles.css)/ })).toBeVisible();
    await expect(editor).not.toBeEmpty();
  });
}
