import { expect, test } from "@playwright/test";

test("theme preferences unify root and workspace appearance with computed colors", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/settings");

  // Default dark mode check
  await expect(page.locator("html")).toHaveAttribute("data-theme", /dark|light/);

  // Switch to Light mode via stored authoritative preference and verify live workspace
  await page.evaluate(() => {
    localStorage.setItem(
      "runium:theme:v1",
      JSON.stringify({ app: "light", editor: "match", terminal: "match" }),
    );
  });
  await page.goto("/workspace");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-editor-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-terminal-theme", "light");
  await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", "light");

  const lightTokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      bg: style.getPropertyValue("--rn-bg").trim(),
      text: style.getPropertyValue("--rn-text").trim(),
      editorBg: style.getPropertyValue("--rn-editor-bg").trim(),
    };
  });
  expect(lightTokens.bg).toBe("#fafafa");
  expect(lightTokens.text).toBe("#000000");
  expect(lightTokens.editorBg).toBe("#ffffff");
  await page.screenshot({ path: "test-results/theme-light-workspace.png" });

  // Switch to Dark app + Light editor override and verify independence
  await page.evaluate(() => {
    localStorage.setItem(
      "runium:theme:v1",
      JSON.stringify({ app: "dark", editor: "light", terminal: "dark" }),
    );
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-editor-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-terminal-theme", "dark");
  await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", "dark");

  const mixedTokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      bg: style.getPropertyValue("--rn-bg").trim(),
      editorBg: style.getPropertyValue("--rn-editor-bg").trim(),
      terminalBg: style.getPropertyValue("--rn-terminal-bg").trim(),
    };
  });
  expect(mixedTokens.bg).toBe("#141414");
  expect(mixedTokens.editorBg).toBe("#ffffff");
  expect(mixedTokens.terminalBg).toBe("#111111");
  await page.screenshot({ path: "test-results/theme-dark-workspace.png" });

  // Verify System mode follows browser prefers-color-scheme live without reload
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => {
    localStorage.setItem(
      "runium:theme:v1",
      JSON.stringify({ app: "system", editor: "match", terminal: "match" }),
    );
  });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".cp-ide")).toHaveAttribute("data-theme", "dark");
});
