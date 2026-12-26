import { expect, test } from "@playwright/test";

test("activity destinations preserve the sidebar width and workspace", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const rail = page.getByRole("toolbar", { name: "Workspace views" });
  const pane = page.locator(".ly-workbench-sidebar-pane");
  await expect(pane).toBeVisible();
  const initial = (await pane.boundingBox())!;
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await expect(editor).toBeVisible();
  for (const label of ["Search", "Packages", "History", "Git", "Tests", "JS Debugger", "Python", "Files"]) {
    const button = rail.getByRole("button", { name: label, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const current = (await pane.boundingBox())!;
    expect(Math.abs(current.x - initial.x)).toBeLessThan(2);
    expect(Math.abs(current.width - initial.width)).toBeLessThan(2);
    await expect(editor).toBeVisible();
  }
  await page.getByRole("separator", { name: "Resize sidebar" }).press("Shift+ArrowRight");
  await expect.poll(async () => (await pane.boundingBox())!.width).toBeGreaterThan(initial.width + 20);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(pane).toBeHidden();
  await rail.getByRole("button", { name: "Files", exact: true }).click();
  await expect(pane.getByRole("tree", { name: "Project files" })).toBeVisible();
});
