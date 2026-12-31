import { expect, test } from "@playwright/test";
import { chooseVibeModel, connectVibe, installVibeProviderMock } from "./helpers/vibe";

test("each development view has a clear identity and preserves the active project", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await installVibeProviderMock(page);
  await page.goto("/workspace");

  const shell = page.locator(".cp-ide");
  const advancedActions = page.getByRole("group", { name: "Pro Dev commands" });
  const preview = page.frameLocator('iframe[title="Runium Preview"]:visible');
  const projectPicker = page.getByRole("combobox", { name: "Select project" });
  const projectId = await projectPicker.getAttribute("data-value");
  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "simple");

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
  await expect.poll(() => page.locator('.rn-mode-switch button[data-view="simple"] svg').evaluate(element => getComputedStyle(element).color)).toBe("rgb(98, 203, 189)");
  await expect(page.locator(".rn-view-identity")).toHaveCount(0);
  await expect(page.locator(".rn-mode-switch")).toHaveAttribute("data-active-view", "simple");
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeVisible();
  await expect(page.locator(".cs-playground")).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/product-identity-simple-1440.png", fullPage: true });

  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "advanced");
  await expect.poll(() => page.locator('.rn-mode-switch button[data-view="advanced"] svg').evaluate(element => getComputedStyle(element).color)).toBe("rgb(117, 168, 248)");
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
  await expect.poll(() => page.locator('.rn-mode-switch button[data-view="vibe"] svg').evaluate(element => getComputedStyle(element).color)).toBe("rgb(180, 154, 255)");
  await shell.evaluate(element => element.setAttribute("data-theme", "light"));
  await expect.poll(() => page.locator('.rn-mode-switch button[data-view="vibe"] svg').evaluate(element => getComputedStyle(element).color)).toBe("rgb(115, 74, 194)");
  await shell.evaluate(element => element.removeAttribute("data-theme"));
  await expect(page.locator(".rn-view-identity")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Vibe Code workspace", exact: true })).toBeVisible();
  await expect(page.getByLabel("Message Runium")).toBeVisible();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const modelSelector = page.getByRole("combobox", { name: "Model" });
  await chooseVibeModel(page, "qwen3.5:397b");
  await expect(modelSelector).toContainText("qwen3.5:397b");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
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
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
  await expect(preview.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.screenshot({ path: "docs/design/evidence/product-identity-simple-390.png", fullPage: true });

  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toBeHidden();
  await page.setViewportSize({ width: 820, height: 844 });
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(shell).toHaveAttribute("data-workspace-mode", "advanced");
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible();
  await expect(advancedActions.getByRole("button", { name: "Open file" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "docs/design/evidence/product-identity-advanced-820.png", fullPage: true });

  const sharedPrototype = "<div class=\"card\"><h2>Shared cross-view prototype</h2><p id=\"count\">0</p><div class=\"row\"><button id=\"dec\">−</button><button id=\"inc\">+</button></div></div>";
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("textbox", { name: "Code editor index.html" }).fill(sharedPrototype);
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await preview.getByRole("button", { name: "+", exact: true }).click();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Shared cross-view prototype");
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Source", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("Shared cross-view prototype");
  await page.screenshot({ path: "docs/design/evidence/product-identity-cross-view-source-390.png", fullPage: true });
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Shared cross-view prototype" })).toBeVisible();
  await expect(preview.locator("#count")).toHaveText("1");
  await page.screenshot({ path: "docs/design/evidence/product-identity-cross-view-preview-390.png", fullPage: true });
});
