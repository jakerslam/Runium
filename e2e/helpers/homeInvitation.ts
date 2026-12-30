import type { Page } from "@playwright/test";

/** Dismiss the optional invitation when testing another home workflow. */
export async function dismissHomeInvitation(page: Page) {
  const url = new URL(page.url());
  if (url.pathname !== "/" || (url.hash && url.hash !== "#/home/overview")) return;
  const dialog = page.getByRole("dialog", { name: "Welcome to Runium" });
  await dialog.getByRole("button", { name: "Continue locally" }).click();
}
