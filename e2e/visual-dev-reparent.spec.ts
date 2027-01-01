import { expect, test } from "@playwright/test";

test.skip(process.env.VITE_VISUAL_DEV_ENABLED === "false", "Visual Dev is disabled.");

test("move a layer into a nested container and undo through the workspace", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  const heading = canvas.getByRole("heading", { name: "Counter" });
  await heading.click({ timeout: 60000 });
  if (process.env.RUNIUM_CAPTURE_VISUAL_EVIDENCE) await page.screenshot({ path: testInfo.outputPath("before.png") });
  await workspace.locator("summary").filter({ hasText: "Move layer" }).click();
  const destination = workspace.getByRole("combobox", { name: "Move layer into" });
  const containers = destination.locator("option").filter({ hasText: /^div · line/ });
  await expect(containers).toHaveCount(2);
  await destination.selectOption({ label: await containers.last().textContent() ?? "" });
  await workspace.getByRole("button", { name: "Move layer", exact: true }).click();
  await page.getByRole("contentinfo").getByRole("button", { name: "Move layer", exact: true }).click();
  await expect(workspace.getByRole("status")).toContainText("Layer move saved.");
  await expect(canvas.locator(".row").getByRole("heading", { name: "Counter" })).toBeVisible();
  if (process.env.RUNIUM_CAPTURE_VISUAL_EVIDENCE) await page.screenshot({ path: testInfo.outputPath("after.png") });
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(canvas.locator(".row").getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Undo visual edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Undo saved.");
  await expect(heading).toBeVisible();
});

test("extract a static React heading into a reusable component", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const { dismissHomeInvitation } = await import("./helpers/homeInvitation");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Component extraction study");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "React + TypeScript" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  const heading = canvas.getByRole("heading", { name: "React + TypeScript" });
  await heading.click({ timeout: 60000 });
  await workspace.locator("summary").filter({ hasText: "Create component" }).click();
  await workspace.getByRole("textbox", { name: "Component name" }).fill("CardHeading");
  await workspace.getByRole("button", { name: "Create component" }).click();
  await page.getByRole("contentinfo").getByRole("button", { name: "Create component" }).click();
  await expect(workspace.getByRole("status")).toContainText("Component created and saved.");
  await expect(heading).toBeVisible();
  await workspace.getByRole("button", { name: "Interact", exact: true }).click();
  await canvas.getByRole("button", { name: "Count: 0" }).click();
  await expect(canvas.getByRole("button", { name: "Count: 1" })).toBeVisible();
  await workspace.getByRole("button", { name: "Undo visual edit" }).click();
  await expect(workspace.getByRole("status")).toContainText("Undo saved.");
});

test("drag an authored layer into a sibling container", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const canvas = page.frameLocator('iframe[title="Visual Dev canvas"]');
  await expect(canvas.getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Expand div" }).first().click();
  const source = workspace.getByRole("button", { name: /^h2 Counter/ });
  const destination = workspace.locator(".vd-tree-row").filter({ has: page.getByRole("button", { name: /^div row/ }) });
  await expect(source).toBeVisible();
  await expect(destination).toBeVisible();
  const bounds = await destination.boundingBox();
  if (!bounds) throw new Error("Layer target is not visible.");
  await source.dragTo(destination, { targetPosition: { x: bounds.width / 2, y: bounds.height / 2 } });
  await page.getByRole("contentinfo").getByRole("button", { name: "Move layer", exact: true }).click();
  await expect(workspace.getByRole("status")).toContainText("Layer move saved.");
  await expect(canvas.locator(".row").getByRole("heading", { name: "Counter" })).toBeVisible();
});
