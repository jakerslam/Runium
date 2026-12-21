import { expect, test } from "@playwright/test";

test("each development view has a clear identity and preserves the active project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/vibe", route => route.request().method() === "GET"
    ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ configured: false, models: ["gpt-4.1-mini", "gpt-4.1", "o4-mini"] }) })
    : route.continue());
  await page.goto("/");

  const shell = page.locator(".cp-ide");
  const advancedActions = page.getByRole("group", { name: "Advanced Dev commands" });
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  const projectId = await projectPicker.getAttribute("data-value");

  await page.getByRole("button", { name: "Project Options" }).click();
  const projectOptions = page.getByRole("region", { name: "Project options" });
  await expect(projectOptions).toBeVisible();
  const projectOptionsBox = await projectOptions.boundingBox();
  const projectHeaderBox = await page.locator(".rn-project-header").boundingBox();
  expect(projectOptionsBox).not.toBeNull();
  expect(projectHeaderBox).not.toBeNull();
  expect(projectOptionsBox!.x - projectHeaderBox!.x).toBeLessThan(20);
  await page.keyboard.press("Escape");
  await expect(projectOptions).toBeHidden();

  await expect(shell).toHaveAttribute("data-workspace-mode", "simple");
  await expect(page.locator(".rn-view-identity")).toHaveCount(0);
  await expect(page.locator(".rn-mode-switch")).toHaveAttribute("data-active-view", "simple");
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
  await expect(page.locator(".cs-playground")).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/product-identity-simple-1440.png", fullPage: true });

  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "advanced");
  await expect(advancedActions.getByRole("button", { name: "Open file" })).toBeVisible();
  await expect(advancedActions.getByRole("button", { name: "Command palette" })).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible({ timeout: 15_000 });
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(projectPicker).toHaveAttribute("data-value", projectId ?? "");
  await page.screenshot({ path: "docs/design/evidence/product-identity-advanced-1440.png", fullPage: true });

  await advancedActions.getByRole("button", { name: "Open file" }).click();
  const quickOpen = page.getByRole("dialog", { name: "Open file" });
  await expect(quickOpen).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(quickOpen).toBeHidden();
  await expect(advancedActions.getByRole("button", { name: "Open file" })).toBeFocused();
  await advancedActions.getByRole("button", { name: "Command palette" }).click();
  const commandPalette = page.getByRole("dialog", { name: "Command palette" });
  await expect(commandPalette).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(commandPalette).toBeHidden();
  await expect(advancedActions.getByRole("button", { name: "Command palette" })).toBeFocused();

  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "vibe");
  await expect(page.locator(".rn-view-identity")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Vibe Code workspace", exact: true })).toBeVisible();
  await expect(page.getByLabel("Message Runium")).toBeVisible();
  const modelSelector = page.getByRole("combobox", { name: "Model" });
  await expect(modelSelector).toHaveValue("gpt-4.1-mini");
  await modelSelector.selectOption("gpt-4.1");
  await expect(modelSelector).toHaveValue("gpt-4.1");
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await expect(projectPicker).toHaveAttribute("data-value", projectId ?? "");
  await page.screenshot({ path: "docs/design/evidence/product-identity-vibe-1440.png", fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("region", { name: "Vibe Code workspace", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "docs/design/evidence/product-identity-vibe-390.png", fullPage: true });

  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "simple");
  await expect(page.locator(".rn-view-identity")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/product-identity-simple-390.png", fullPage: true });

  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "advanced");
  await expect(page.getByRole("navigation", { name: "Workspace panes" })).toBeVisible();
  await expect(advancedActions.getByRole("button", { name: "Open file" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "docs/design/evidence/product-identity-advanced-390.png", fullPage: true });

  const sharedPrototype = "<div class=\"card\"><h2>Shared cross-view prototype</h2><p id=\"count\">0</p><div class=\"row\"><button id=\"dec\">−</button><button id=\"inc\">+</button></div></div>";
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor index.html" }).fill(sharedPrototype);
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Shared cross-view prototype");
  await page.getByRole("navigation", { name: "Workspace panes" }).getByRole("combobox", { name: "Workspace panel" }).selectOption({ label: "Preview" });
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Shared cross-view prototype");
  await page.screenshot({ path: "docs/design/evidence/product-identity-cross-view-source-390.png", fullPage: true });
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.screenshot({ path: "docs/design/evidence/product-identity-cross-view-preview-390.png", fullPage: true });
});
