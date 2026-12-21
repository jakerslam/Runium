import type { Locator, Page } from "@playwright/test";

/** Operate Runium's accessible combobox/listbox controls as a user would. */
export async function chooseRuniumOption(
  page: Page,
  control: Locator,
  option: string | { index: number },
) {
  await control.click();
  if (typeof option === "string") {
    await page.getByRole("option").filter({ hasText: option }).first().click();
  } else {
    await page.getByRole("option").nth(option.index).click();
  }
}

/** Accept a Runium prompt or confirmation dialog. */
export async function acceptRuniumDialog(page: Page, value?: string) {
  const dialog = page.getByRole("dialog").last();
  await dialog.waitFor({ state: "visible" });
  if (value !== undefined) await dialog.getByRole("textbox", { name: "Value" }).fill(value);
  await dialog.getByRole("button").last().click();
}
