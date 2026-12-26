import { expect, test } from "@playwright/test";

test("restored activity sidebar has no vertical header gutter", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const sidebar = page.locator(".ly-workbench-sidebar-pane");
  const assertGeometry = async () => {
    await expect(sidebar).toBeVisible();
    await expect(page.locator(".ly-workbench-sidebar-header")).toBeVisible();
    await expect.poll(async () => {
      const railBox = await rail.boundingBox();
      const sidebarBox = await sidebar.boundingBox();
      return railBox && sidebarBox ? Math.abs(sidebarBox.x - railBox.x - railBox.width) : Infinity;
    }).toBeLessThan(2);
  };
  await assertGeometry();
  await page.getByRole("separator", { name: "Resize sidebar" }).focus();
  await page.keyboard.press("Shift+ArrowRight");
  const width = (await sidebar.boundingBox())!.width;
  for (const name of ["Search", "Files"]) {
    await rail.getByRole("button", { name, exact: true }).click();
    await assertGeometry();
    await page.reload();
    if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
    await assertGeometry();
    await expect.poll(async () => (await sidebar.boundingBox())?.width ?? 0).toBe(width);
  }
});
