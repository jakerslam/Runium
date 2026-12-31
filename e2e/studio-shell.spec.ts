import { openWorkspaceAction } from "./helpers/projectMenu";
import { openPlaygroundSettings } from "./helpers/projectMenu";
import { expect, test } from "@playwright/test";

test("shared Studio navigation and actions remain available across views", async ({ page }) => {
  await page.goto("/workspace");
  const modes = page.getByRole("group", { name: "Workspace mode" });
  await expect(modes).toBeVisible();
  const header = page.locator(".rn-project-header");
  const center = async () => { const box = await modes.boundingBox(); return box!.x + box!.width / 2; };
  const initialCenter = await center();
  for (const name of ["Simple Dev", "Pro Dev", "Vibe Code"]) {
    await modes.getByRole("button", { name }).click();
    await expect(modes.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    expect(Math.abs(await center() - initialCenter)).toBeLessThan(2);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(48);
  }
  await page.keyboard.press("ControlOrMeta+s");
  await header.getByRole("button", { name: "Run", exact: true }).click();
  await header.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByLabel("Publish to GitHub Pages")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await header.getByRole("button", { name: "Feedback", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
  await page.keyboard.press("Escape");
  await header.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
});

test("Studio toolbars fit narrow viewports and keep utilities in overflow", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev" }).click();
  for (const width of [320, 390, 480, 768, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 700 });
    const geometry = await page.locator(".rn-project-header").evaluate(header => {
      const rect = header.getBoundingClientRect();
      const controls = [...header.querySelectorAll<HTMLElement>("button, a")].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
      return { height: rect.height, overflow: document.documentElement.scrollWidth > innerWidth,
        outside: controls.filter(el => { const r = el.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1; }).length };
    });
    expect(geometry.overflow).toBe(false);
    expect(geometry.outside).toBe(0);
    expect(geometry.height).toBeLessThanOrEqual(width <= 700 ? 80 : 48);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await openWorkspaceAction(page, "Publish");
  await expect(page.getByLabel("Publish to GitHub Pages")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await openWorkspaceAction(page, "Share");
});

test("editor theme applies to files restored after switching views", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await page.getByRole("button", { name: "Pro Dev" }).click();
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await openPlaygroundSettings(page);
  await page.getByRole("region", { name: "Project Settings" }).getByRole("combobox", { name: "Editor theme", exact: true }).click();
  await page.getByRole("option", { name: "Light", exact: true }).click();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();
  await expect.poll(() => page.locator(".cm-editor").first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Pro Dev" }).click();
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await expect.poll(() => page.locator(".cm-editor").first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
});
