import { expect, test } from "@playwright/test";

test("Pro Dev panels keep compact controls and fit narrow workspaces", async ({ page }) => {
  for (const width of [1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/workspace");
    const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
    if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
    const rail = page.getByRole("toolbar", { name: "Workspace views" });
    for (const [activity, type] of [
      ["Search", "search"], ["Packages", "dependencies"], ["History", "history"],
      ["Git", "git"], ["Tests", "tests"], ["JS Debugger", "step-debugger"], ["Python", "python"],
    ]) {
      await rail.getByRole("button", { name: activity, exact: true }).click();
      await expect(rail.getByRole("button", { name: activity, exact: true })).toHaveAttribute("aria-pressed", "true");
      const panel = page.locator(`[data-workbench-panel-type="${type}"] .cp-dock-panel:visible, .ly-workbench-sidebar-body > .cp-dock-panel:not(.cp-explorer):visible`);
      await expect(panel, `${activity} panel should be visible at ${width}px`).toBeVisible();
      await panel.screenshot({ path: `test-results/advanced-panel-${type}-${width}.png` });
      const metrics = await panel.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const controls = [...element.querySelectorAll<HTMLElement>('input[type="checkbox"], input[type="radio"], select, .runium-select-trigger')]
          .filter(control => control.getBoundingClientRect().width > 0)
          .map(control => ({ type: control instanceof HTMLInputElement ? control.type : "select", width: control.getBoundingClientRect().width, height: control.getBoundingClientRect().height }));
        const overflowing = [...element.children].map(child => ({ tag: child.tagName, className: (child as HTMLElement).className, left: child.getBoundingClientRect().left, right: child.getBoundingClientRect().right })).filter(child => child.right - child.left > 0 && (child.left < rect.left - 1 || child.right > rect.right + 1));
        return { width: rect.width, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, controls, overflowing };
      });
      expect(metrics.width, `${activity} should have a real sidebar width`).toBeGreaterThan(120);
      expect(metrics.overflowing, `${activity} should not overflow horizontally at ${width}px: ${JSON.stringify(metrics.overflowing)}`).toEqual([]);
      for (const control of metrics.controls) {
        if (control.type === "checkbox" || control.type === "radio") {
          expect(control.width, `${activity} checkbox should stay compact`).toBeLessThanOrEqual(18);
          expect(control.height, `${activity} checkbox should stay compact`).toBeLessThanOrEqual(18);
        }
        if (control.type === "select") expect(control.height, `${activity} select should not stretch`).toBeLessThanOrEqual(36);
      }
    }
  }

  await page.setViewportSize({ width: 390, height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("Source Control keeps the commit composer ahead of repository details", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.locator("section[aria-label='Local Git']");
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.locator(".cp-git-commit")).toBeVisible();
  await panel.screenshot({ path: "test-results/advanced-panel-git-initialized.png" });
  await expect(panel.getByText("GitHub connection and clone")).toBeVisible();
  const firstChange = panel.getByRole("checkbox").first();
  await firstChange.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  const identity = panel.locator(".cp-git-identity");
  await identity.locator("summary").click();
  await identity.getByLabel("Author").fill("Runium User");
  await identity.getByLabel("Email").fill("runium@example.test");
  await panel.getByPlaceholder("Commit message").fill("Add source control panel polish");
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByRole("status")).toContainText("Committed");
});
