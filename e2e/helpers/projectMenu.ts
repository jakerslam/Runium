import { type Locator, type Page } from "@playwright/test";
import { chooseRuniumOption } from "./runiumSelect";

async function projectMenu(page: Page): Promise<Locator> {
  const menu = page.getByRole("region", { name: "Project options" });
  if (!await menu.isVisible()) await page.getByRole("button", { name: "Project Options" }).click();
  await menu.waitFor({ state: "visible" });
  return menu;
}

export async function openProjectSubmenu(page: Page, name: string): Promise<Locator> {
  const menu = await projectMenu(page);
  const submenu = menu.locator(".rn-project-submenu").filter({ hasText: name });
  const summary = submenu.locator("summary");
  if (!await submenu.evaluate(element => (element as HTMLDetailsElement).open)) await summary.click();
  return submenu;
}

export async function clickProjectSubmenuAction(page: Page, submenuName: string, actionName: string) {
  const submenu = await openProjectSubmenu(page, submenuName);
  await submenu.getByRole("button", { name: actionName, exact: true }).click();
}

export async function chooseProjectTemplate(page: Page, templateName: string) {
  const submenu = await openProjectSubmenu(page, "Templates");
  await chooseRuniumOption(page, submenu.getByRole("combobox", { name: "Create from template" }), templateName);
}

export async function clickProjectMenuAction(page: Page, actionName: string) {
  const menu = await projectMenu(page);
  await menu.getByRole("button", { name: new RegExp(`^${actionName}(?:\\s+\\d+)?$`) }).click();
}

export async function openProjectSettings(page: Page) {
  await clickProjectMenuAction(page, "Project settings");
  const settings = page.getByRole("dialog", { name: "Project Settings" });
  await settings.waitFor({ state: "visible" });
  return settings;
}

export async function closeProjectSettings(page: Page) {
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();
}

export async function openPlaygroundSettings(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Project Settings" });
  if (!await dialog.isVisible()) {
    await page.locator('.rn-toolbar-icon[aria-label="Project settings"]').click();
  }
  const details = dialog.locator(".rn-project-playground-settings");
  if (!await details.evaluate(element => (element as HTMLDetailsElement).open)) {
    const summary = details.locator(":scope > summary");
    await summary.focus();
    await summary.press("Enter");
  }
  return dialog.getByRole("region", { name: "Playground settings" });
}

/** Open an action from the compact workspace header when needed. */
export async function openWorkspaceAction(page: Page, name: string) {
  const action = page.locator(".rn-project-header").getByRole("button", { name, exact: true });
  if (!await action.isVisible()) await page.getByRole("button", { name: "More workspace actions" }).click();
  await action.click();
}
