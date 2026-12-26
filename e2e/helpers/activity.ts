import type { Locator } from "@playwright/test";

/** Open an activity without collapsing its already-visible sidebar. */
export async function ensureActivityOpen(button: Locator): Promise<boolean> {
  await button.waitFor({ state: "visible" });
  if (await button.getAttribute("aria-pressed") === "true") { await button.focus(); return false; }
  await button.click();
  return true;
}
