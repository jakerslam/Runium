import { expect, test } from "@playwright/test";
import { chooseRuniumOption } from "./helpers/runiumSelect";

async function openAdvancedWorkspace(page: import("@playwright/test").Page) {
  await page.goto("/workspace");
  const advanced = page.getByRole("button", { name: "Pro Dev" });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await expect(page.getByRole("combobox", { name: "Workspace layout" })).toBeVisible();
  return await expect.poll(() => page.evaluate(() => {
    const projectId = localStorage.getItem("lycium.code-studio.active-project.v1");
    const key = projectId ? `lycium.code-studio.workbench.v2:${projectId}` : "";
    return key && localStorage.getItem(key) ? key : "";
  })).not.toBe("");
}

async function getActiveLayoutKey(page: import("@playwright/test").Page) {
  return page.evaluate(() => `lycium.code-studio.workbench.v2:${localStorage.getItem("lycium.code-studio.active-project.v1")}`);
}

test("obsolete default layout migrates without clearing project data", async ({ page }) => {
  await openAdvancedWorkspace(page);
  const key = await getActiveLayoutKey(page);
  await page.evaluate(key => {
    const layout = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...layout, version: 1, selectedLayoutId: "default-development" }));
    localStorage.setItem("runium-migration-sentinel", "preserved");
  }, key);
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Workspace layout" })).toHaveAttribute("data-value", "default-development");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).version, key)).toBe(5);
  expect(await page.evaluate(() => localStorage.getItem("runium-migration-sentinel"))).toBe("preserved");
});

test("legacy custom layout remains selected until a preset is chosen", async ({ page }) => {
  await openAdvancedWorkspace(page);
  const key = await getActiveLayoutKey(page);
  await page.evaluate(key => {
    const layout = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...layout, version: 1, selectedLayoutId: "custom" }));
  }, key);
  await page.reload();
  const selector = page.getByRole("combobox", { name: "Workspace layout" });
  await expect(selector).toHaveAttribute("data-value", "custom");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).version, key)).toBe(5);
  await expect(page.getByRole("button", { name: "Reset to current default layout" })).toHaveCount(0);
  await chooseRuniumOption(page, selector, "Default development");
  await expect(selector).toHaveAttribute("data-value", "default-development");
});
