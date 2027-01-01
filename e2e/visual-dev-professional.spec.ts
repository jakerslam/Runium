import { expect, test } from "@playwright/test";
import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { strToU8, zipSync } from "fflate";

test("selected visual source can be handed to Vibe for review", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Visual handoff study");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "Studio Atlas website" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const heading = page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Spaces shaped by place." });
  await heading.click({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Ask Vibe Code" }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue(/modify the selected visual element/);
  await expect(page.getByLabel("Attached engineering context")).toContainText("h1");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(heading).toBeVisible();
});

test("shared tokens are confirmed, rendered and retained after reload", async ({ page }) => {
  const archive = zipSync({
    "index.html": strToU8('<html><head><link rel="stylesheet" href="style.css"></head><body><h1>Token study</h1></body></html>'),
    "style.css": strToU8(":root { --brand: #123456; } h1 { color: var(--brand); }")
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "token-study.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("token-study");
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  const heading = page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Token study" });
  await expect(heading).toHaveCSS("color", "rgb(18, 52, 86)", { timeout: 60000 });
  await workspace.getByRole("button", { name: "Tokens" }).click();
  const dialog = page.getByRole("dialog", { name: "Project tokens" });
  await dialog.getByRole("textbox", { name: "Value" }).fill("#abcdef");
  await dialog.getByRole("button", { name: "Update value" }).click();
  await expect(heading).toHaveCSS("color", "rgb(18, 52, 86)");
  await dialog.getByRole("button", { name: "Confirm shared change" }).click();
  await expect(dialog).toBeHidden();
  await expect(heading).toHaveCSS("color", "rgb(171, 205, 239)");
  await page.reload();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  await expect(heading).toHaveCSS("color", "rgb(171, 205, 239)", { timeout: 60000 });
});

test("responsive comparison uses one source and opens the selected viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "New project", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Project name" }).fill("Viewport study");
  await dialog.getByRole("combobox", { name: "Starting template" }).selectOption({ label: "Studio Atlas website" });
  await dialog.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Visual Dev", exact: true }).click();
  const workspace = page.getByRole("region", { name: "Visual Dev workspace" });
  await expect(page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Spaces shaped by place." })).toBeVisible({ timeout: 60000 });
  await workspace.getByRole("button", { name: "Compare viewports" }).click();
  for (const [name, width] of [["Desktop", 1280], ["Tablet", 768], ["Mobile", 390]] as const) {
    const frame = page.frameLocator(`iframe[title="${name} comparison preview"]`);
    await expect.poll(() => frame.locator("body").evaluate(() => window.innerWidth)).toBe(width);
    await expect(frame.locator("h1")).toBeVisible();
  }
  await workspace.getByRole("button", { name: "Edit Mobile" }).click();
  await expect(workspace.getByRole("button", { name: "Mobile", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.frameLocator('iframe[title="Visual Dev canvas"]').getByRole("heading", { name: "Spaces shaped by place." })).toBeVisible();
});
