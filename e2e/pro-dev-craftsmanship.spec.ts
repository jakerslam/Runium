import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.locator(".cm-content").first().waitFor();
});

test("breadcrumbs browse source files and restore keyboard focus", async ({ page }) => {
  const path = page.getByRole("navigation", { name: "File path" }).first();
  await path.getByRole("button", { name: "Project", exact: true }).click();
  const browser = page.getByRole("dialog", { name: "Browse project root" });
  await expect(browser).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(path.getByRole("button", { name: "Project", exact: true })).toBeFocused();
  await path.getByRole("button", { name: "Project", exact: true }).click();
  await browser.getByRole("button", { name: "styles.css", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor styles.css" }).first()).toBeVisible();
});

test("editor focus restores the workbench without replacing its layout", async ({ page }) => {
  const command = async () => {
    await page.keyboard.press("Control+Shift+p");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await palette.getByRole("searchbox").fill("Toggle Editor Focus");
    await page.keyboard.press("Enter");
  };
  await command();
  await expect(page.getByRole("button", { name: "Exit editor focus" })).toBeVisible();
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeHidden();
  await page.getByRole("button", { name: "Exit editor focus" }).click();
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible();
  await expect(page.locator(".cm-content").first()).toBeVisible();
});

test("source control reviews changes with accessible diff controls", async ({ page }) => {
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const git = page.getByRole("region", { name: "Local Git" });
  await git.getByRole("button", { name: "Initialize local repository" }).click();
  await git.getByRole("checkbox", { name: /^script\.js/ }).check();
  await git.getByRole("button", { name: "Compare selected to HEAD" }).click();
  const diff = git.getByRole("region", { name: "Diff for script.js" });
  await expect(diff).toBeVisible();
  await diff.getByRole("button", { name: "Side-by-side diff" }).click();
  await expect(diff.getByRole("button", { name: "Side-by-side diff" })).toHaveAttribute("aria-pressed", "true");
  await diff.getByRole("button", { name: "Next change" }).click();
  await diff.getByRole("button", { name: "Expand diff" }).click();
  const review = page.getByRole("dialog", { name: "Review diff for script.js" });
  await expect(review).toBeVisible();
  await review.getByRole("button", { name: "Side-by-side diff" }).click();
  await page.keyboard.press("Escape");
  await expect(review).toBeHidden();
  await expect(diff.getByRole("button", { name: "Expand diff" })).toBeFocused();
});
