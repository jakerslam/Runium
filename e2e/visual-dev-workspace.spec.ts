import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.skip(process.env.VITE_VISUAL_DEV_ENABLED === "false", "Visual Dev is disabled for this build.");

test("zoom to selection preserves the selected element", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const heading = page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Counter" });
  const zoom = workspace.getByRole("button", { name: "Zoom to selection" });
  await expect(zoom).toBeDisabled();
  await heading.click({ timeout: 60000 });
  await zoom.click();
  await expect(zoom).toBeEnabled();
  await expect(heading).toBeVisible();
  await workspace.getByLabel("Canvas zoom").selectOption("1");
  await expect(workspace.getByLabel("Canvas zoom")).toHaveValue("1");
});

test("visual edits persist through source and view changes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  await expect(workspace).toBeVisible();
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await expect(canvas.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60000 });
  await canvas.getByRole("heading", { name: "Counter" }).click();
  await workspace.getByText("Source and text editing").click();
  await workspace.getByLabel("Property type").selectOption("text");
  await workspace.getByLabel("Text", { exact: true }).fill("Visual counter");
  await workspace.getByRole("button", { name: "Preview change" }).click();
  await expect(canvas.getByRole("heading", { name: "Visual counter" })).toBeVisible();
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
  await expect(canvas.getByRole("heading", { name: "Visual counter" })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.locator(".cm-editor").first()).toBeVisible();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Visual counter" })).toBeVisible({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(workspace.getByRole("button", { name: "Mobile", exact: true })).toHaveAttribute("aria-pressed", "true");
  await workspace.getByRole("button", { name: "Undo visual edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Undo saved.");
  await expect(canvas.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60000 });
});

test("canvas styling and layout controls use the shared source", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  await workspace.getByText("Source and text editing").click();
  await workspace.getByRole("combobox", { name: "Property", exact: true }).selectOption("color");
  await workspace.getByLabel("Value", { exact: true }).fill("rgb(255, 0, 0)");
  await workspace.getByRole("button", { name: "Preview change" }).click();
  await expect(canvas.getByRole("heading", { name: "Counter" })).toHaveCSS("color", "rgb(255, 0, 0)");
  await workspace.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Counter" })).not.toHaveCSS("color", "rgb(255, 0, 0)");
  const separator = workspace.getByRole("separator", { name: "Resize Layers" });
  await separator.focus();
  await page.keyboard.press("ArrowRight");
  await expect(separator).toHaveAttribute("aria-valuenow", "236");
  await workspace.getByRole("button", { name: "Collapse Properties" }).click();
  await workspace.getByRole("button", { name: "Expand Properties" }).click();
});

test("runtime copies remain read only and keyboard resize can be cancelled", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  const heading = canvas.getByRole("heading", { name: "Counter" });
  await heading.click({ timeout: 60000 });
  const resize = workspace.getByRole("button", { name: "Resize width" });
  await resize.focus();
  await page.keyboard.press("ArrowRight");
  await expect(workspace.getByRole("button", { name: "Apply and save" })).toBeVisible();
  await workspace.getByRole("button", { name: "Cancel", exact: true }).click();
  await heading.evaluate(el => el.replaceWith(el.cloneNode(true)));
  await heading.click();
  await expect(workspace.getByText("This runtime element has no editable source mapping.")).toBeVisible();
});

test("linked styles and structural changes update authored source", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Visual source study");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "Website starter" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.locator("h1").click({ timeout: 60000 });
  await workspace.getByText("Source and text editing").click();
  await workspace.getByRole("combobox", { name: "Property type" }).selectOption("css");
  await workspace.getByRole("checkbox", { name: "Apply to all matches" }).check();
  await workspace.getByRole("textbox", { name: "Value" }).fill("32px");
  await workspace.getByRole("button", { name: "Preview change" }).click();
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await page.getByRole("button", { name: "Apply source edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
  await expect(canvas.locator("h1")).toHaveCSS("font-size", "32px");
  await canvas.locator("main").click({ position: { x: 10, y: 10 } });
  await workspace.getByText("Insert into container").click();
  await workspace.getByRole("textbox", { name: "Content", exact: true }).fill("New visual paragraph");
  await workspace.getByRole("button", { name: "Insert element" }).click();
  await page.getByRole("button", { name: "Apply source change" }).click();
  await expect(canvas.getByText("New visual paragraph")).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByText("New visual paragraph")).toBeVisible();
});

for (const theme of ["light", "dark"] as const) {
  test(`Visual Dev controls pass automated accessibility checks in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
    await page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
    await page.evaluate(value => {
      document.documentElement.dataset.theme = value;
      document.querySelector<HTMLElement>(".cp-ide")!.dataset.theme = value;
    }, theme);
    const result = await new AxeBuilder({ page }).include(".visual-dev").exclude("iframe")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations).toEqual([]);
  });
}

test("source edits return to Visual Dev through the other views", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  await workspace.getByRole("button", { name: "View source" }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" }).first();
  await expect(editor).toBeVisible();
  await editor.fill("<main><h1>Source changed</h1></main>");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Source changed" })).toBeVisible();
});

test("Studio Atlas supports contextual edits and retains source after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Atlas visual review");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "Studio Atlas website" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Spaces shaped by place." }).click({ timeout: 60000 });
  if (process.env.RUNIUM_VISUAL_EVIDENCE) await page.screenshot({ path: process.env.RUNIUM_VISUAL_EVIDENCE });
  const text = workspace.getByRole("textbox", { name: "Element text" });
  await text.fill("Spaces for everyday life.");
  await text.press("Enter");
  await expect(canvas.getByRole("heading", { name: "Spaces for everyday life." })).toBeVisible();
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Spaces for everyday life." })).toBeVisible({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Interact", exact: true }).click();
  await canvas.getByRole("button", { name: "Public" }).click();
  await expect(canvas.getByRole("heading", { name: "North Library" })).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Courtyard House" })).toBeHidden();
});

test("React visual source edits preserve interaction and persist", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("React visual core");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "React + TypeScript" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "React + TypeScript" }).click({ timeout: 60000 });
  await workspace.getByRole("textbox", { name: "Element text" }).fill("React visual");
  await workspace.getByRole("textbox", { name: "Element text" }).press("Enter");
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await page.getByRole("button", { name: "Apply source edit" }).click();
  await expect(canvas.getByRole("heading", { name: "React visual" })).toBeVisible();
  await workspace.getByRole("button", { name: "Interact", exact: true }).click();
  await canvas.getByRole("button", { name: "Count: 0" }).click();
  await expect(canvas.getByRole("button", { name: "Count: 1" })).toBeVisible();
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "React visual" })).toBeVisible({ timeout: 60000 });
});

test("multi selection applies one source transaction", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  await canvas.locator("#inc").click({ modifiers: ["Shift"] });
  await expect(workspace.getByText("2 elements", { exact: true })).toBeVisible();
  const opacity = workspace.getByText("Effects", { exact: true });
  await opacity.click();
  await workspace.getByRole("textbox", { name: "Opacity" }).fill("0.8");
  await workspace.getByRole("textbox", { name: "Opacity" }).press("Enter");
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await page.getByRole("button", { name: "Apply source edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
});

test("corner resize saves once and narrow windows collapse side panels", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await canvas.getByRole("heading", { name: "Counter" }).click({ timeout: 60000 });
  const corner = workspace.getByRole("button", { name: "Resize corner" });
  const box = await corner.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + 25, box!.y + 20, { steps: 5 });
  await page.mouse.up();
  await workspace.getByRole("button", { name: "Apply and save" }).click();
  await page.getByRole("button", { name: "Apply source edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Source change saved.");
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(workspace.getByRole("button", { name: "Expand Layers" })).toBeVisible();
  await expect(workspace.getByRole("button", { name: "Expand Properties" })).toBeVisible();
  const narrowCanvas = workspace.locator(".vd-canvas");
  const canvasWidth = (await narrowCanvas.boundingBox())!.width;
  await workspace.getByRole("button", { name: "Expand Properties" }).click();
  await expect(workspace.getByRole("button", { name: "Collapse Properties" })).toBeVisible();
  const inspectorBounds = (await workspace.locator(".vd-inspector").boundingBox())!;
  const workspaceBounds = (await workspace.boundingBox())!;
  expect(inspectorBounds.width).toBeGreaterThanOrEqual(200);
  expect(inspectorBounds.x + inspectorBounds.width).toBeLessThanOrEqual(workspaceBounds.x + workspaceBounds.width);
  expect((await narrowCanvas.boundingBox())!.width).toBe(canvasWidth);
  await workspace.getByRole("button", { name: "Expand Layers" }).click();
  expect((await workspace.locator(".vd-layers").boundingBox())!.width).toBeGreaterThanOrEqual(200);
  expect((await narrowCanvas.boundingBox())!.width).toBe(canvasWidth);
});
