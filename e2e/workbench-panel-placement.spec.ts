import { expect, test } from "@playwright/test";

test("Add panel opens in the viewport after closing all viewport panels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const explorer = page.locator('[data-workbench-panel-type="explorer"]');
  await expect(explorer).toBeAttached();
  const closeViewport = page.getByRole("button", {
    name: /^Close (Editor|Preview|Problems|Debug Console|Build Output|Terminal|Tests)$/,
  });
  for (let i = 0; i < 12 && await closeViewport.count(); i++) {
    const count = await page.locator("[data-workbench-panel-type]").count();
    await closeViewport.first().click();
    await expect.poll(() => page.locator("[data-workbench-panel-type]").count()).toBeLessThan(count);
  }
  await expect(explorer).toBeAttached();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search\b/ }).click();
  const search = page.locator('[data-workbench-panel-type="search"]');
  await expect(search).toBeVisible();
  await expect(search).not.toHaveClass(/ly-workbench-sidebar-panel/);
  await expect(page.locator(".ly-workbench-sidebar-group [data-workbench-panel-type='search']")).toHaveCount(0);
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Tests\b/ }).click();
  await expect(page.locator('[data-workbench-panel-type="tests"]')).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-group [data-workbench-panel-type='tests']")).toHaveCount(0);
  await page.locator(".ly-workbench-sidebar-group").getByRole("button", { name: /^Add panel to group / }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Build Output\b/ }).click();
  await expect(page.locator('[data-workbench-panel-type="build-output"]')).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-group [data-workbench-panel-type='build-output']")).toHaveCount(0);
});

test("Add panel uses the editor viewport when the output group is active", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const output = page.locator('[data-workbench-panel-types~="problems"]');
  await expect(output).toBeVisible();
  await output.getByRole("button", { name: /^Add panel to group / }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search\b/ }).click();
  await expect(page.locator('[data-workbench-panel-types~="editor"][data-workbench-panel-types~="search"]')).toBeVisible();
  await expect(output).not.toHaveAttribute("data-workbench-panel-types", /\bsearch\b/);
});

test("Add panel recovers an empty Advanced Dev workbench", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(page.locator("[data-workbench-panel-type]").first()).toBeAttached();
  const close = page.getByRole("button", {
    name: /^Close (Editor|Explorer|Preview|Problems|Debug Console|Build Output|Terminal|Tests)$/,
  });
  for (let i = 0; i < 12 && await close.count(); i++) {
    const count = await page.locator("[data-workbench-panel-type]").count();
    await close.first().click();
    await expect.poll(() => page.locator("[data-workbench-panel-type]").count()).toBeLessThan(count);
  }
  await expect(page.locator("[data-workbench-panel-type]")).toHaveCount(0);
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Editor\b/ }).click();
  await expect(page.locator('[data-workbench-panel-type="editor"]')).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-group")).toHaveCount(0);
});

test("Clicking a file reopens an editor in the viewport after its panel was closed", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Close Editor", exact: true }).click();
  await expect(page.locator('[data-workbench-panel-type="editor"]')).toHaveCount(0);
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  const explorer = page.locator('[data-workbench-panel-type="explorer"]');
  await explorer.getByRole("button", { name: "styles.css", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" })).toBeVisible();
  await expect(page.locator('[data-workbench-panel-types~="editor"]')).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-group[data-workbench-panel-types~='editor']")).toHaveCount(0);
  await explorer.getByRole("button", { name: "script.js", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor script.js" })).toBeVisible();
  await expect(page.locator('[data-workbench-panel-type="editor"]')).toHaveCount(1);
});

test("Clicking an uploaded image reopens its file preview in the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await page.getByRole("button", { name: "New file or folder" }).click();
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "Upload Files" }).click();
  await (await chooserPromise).setFiles({
    name: "example.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64"),
  });
  const file = page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "example.png", exact: true });
  await expect(file).toBeVisible();
  await page.getByRole("button", { name: "Close Editor", exact: true }).click();
  await file.click();
  await expect(page.locator('[data-workbench-panel-types~="editor"]')).toBeVisible();
  await expect(page.getByRole("img", { name: "example.png" })).toBeVisible();
  await expect(page.locator(".ly-workbench-sidebar-group[data-workbench-panel-types~='editor']")).toHaveCount(0);
});
