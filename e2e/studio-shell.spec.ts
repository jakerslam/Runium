import { expect, test } from "@playwright/test";

test("shared Studio navigation and actions remain available across views", async ({ page }) => {
  await page.goto("/workspace");
  const modes = page.getByRole("group", { name: "Workspace mode" });
  await expect(modes).toBeVisible();
  const header = page.locator(".rn-project-header");
  const center = async () => { const box = await modes.boundingBox(); return box!.x + box!.width / 2; };
  const initialCenter = await center();
  for (const name of ["Simple Dev", "Advanced Dev", "Vibe Code"]) {
    await modes.getByRole("button", { name }).click();
    await expect(modes.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    expect(Math.abs(await center() - initialCenter)).toBeLessThan(2);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(48);
  }
  await header.getByRole("button", { name: "Save", exact: true }).click();
  await header.getByRole("button", { name: "Stop", exact: true }).click();
  await header.getByRole("button", { name: "Run", exact: true }).click();
  await header.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByLabel("Publish to GitHub Pages")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await header.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("button", { name: "Send feedback" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(header.getByRole("button", { name: "More actions" })).toBeFocused();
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
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByLabel("Publish to GitHub Pages")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("button", { name: "Share snapshot" })).toBeVisible();
});

test("editor theme applies to files restored after switching views", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await page.getByRole("button", { name: "Advanced Dev" }).click();
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("combobox", { name: "Editor theme" }).click();
  await page.getByRole("option", { name: "Light", exact: true }).click();
  await expect.poll(() => page.locator(".cm-editor").first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Advanced Dev" }).click();
  await page.getByRole("button", { name: "Simple Dev" }).click();
  await expect.poll(() => page.locator(".cm-editor").first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
});
