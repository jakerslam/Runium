import { expect, test } from "@playwright/test";

test("restored activity sidebar has no vertical header gutter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  await expect(rail).toBeVisible();
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some(key => key.startsWith("lycium.code-studio.workbench.v2:")))).toBe(true);

  for (const position of ["left", "right"] as const) {
    // Simulate a previously saved layout with a vertical Dockview header.
    const changed = await page.evaluate((headerPosition) => {
      const key = Object.keys(localStorage).find(key => key.startsWith("lycium.code-studio.workbench.v2:") && !key.includes(":saved-layouts") && !key.includes(":activity-view"));
      if (!key) return false;
      const saved = JSON.parse(localStorage.getItem(key)!);
      if (!saved.layout?.edgeGroups?.left?.group) return false;
      saved.layout.edgeGroups.left.group.headerPosition = headerPosition;
      saved.selectedLayoutId = "custom";
      localStorage.setItem(key, JSON.stringify(saved));
      return true;
    }, position);
    expect(changed).toBe(true);
    await page.reload();
    await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
    await expect(rail).toBeVisible();
    const group = page.locator(".ly-workbench-sidebar-group");
    await expect(group).toHaveClass(/dv-groupview-header-top/);
    await expect.poll(async () => {
      const railBox = await rail.boundingBox();
      const contentBox = await group.locator(":scope > .dv-content-container").boundingBox();
      return railBox && contentBox ? Math.abs(contentBox.x - (railBox.x + railBox.width)) : Infinity;
    }).toBeLessThan(2);
    await rail.getByRole("button", { name: "Search", exact: true }).click();
    await expect(group).toHaveClass(/dv-groupview-header-top/);
    await rail.getByRole("button", { name: "Files", exact: true }).click();
  }
});
