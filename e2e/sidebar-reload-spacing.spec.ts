import { expect, test } from "@playwright/test";

test("restored sidebar retains its width and sits beside the activity rail", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const pane = page.locator(".ly-workbench-sidebar-pane");
  const resize = page.getByRole("separator", { name: "Resize sidebar" });
  await expect(pane).toBeVisible();
  await resize.focus();
  await resize.press("Shift+ArrowRight");
  const width = (await pane.boundingBox())!.width;
  await page.reload();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  await expect(pane).toBeVisible();
  await expect.poll(async () => Math.abs((await pane.boundingBox())!.width - width)).toBeLessThan(2);
  const railBox = (await rail.boundingBox())!;
  expect(Math.abs((await pane.boundingBox())!.x - railBox.x - railBox.width)).toBeLessThan(2);
  await rail.getByRole("button", { name: "Search", exact: true }).click();
  await expect(pane.getByRole("searchbox", { name: "Search all project files" })).toBeVisible();
});
