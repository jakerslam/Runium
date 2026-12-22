import type { Page } from "@playwright/test";

export async function ensureProjectOptionsOpen(page: Page) {
  const options = page.getByRole("region", { name: "Project options" });
  if (!await options.isVisible()) await page.getByRole("button", { name: "Project Options" }).click();
  return options;
}

export async function openProjectSubmenu(page: Page, label: string) {
  const options = await ensureProjectOptionsOpen(page);
  const submenu = options.locator(".rn-project-submenu").filter({ hasText: label }).first();
  await submenu.locator("summary").click();
  return submenu;
}

export async function clickProjectSubmenuAction(page: Page, submenuLabel: string, actionLabel: string) {
  const submenu = await openProjectSubmenu(page, submenuLabel);
  await submenu.getByRole("button", { name: actionLabel, exact: true }).click();
}

export async function chooseProjectTemplate(page: Page, label: string) {
  const submenu = await openProjectSubmenu(page, "Templates");
  const picker = submenu.getByRole("combobox", { name: "Create from template" });
  const { chooseRuniumOption } = await import("./runiumSelect");
  await chooseRuniumOption(page, picker, label);
}
