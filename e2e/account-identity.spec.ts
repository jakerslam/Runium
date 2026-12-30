import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

test("guest sign-in is optional and local profile remains editable", async ({ page }) => {
  await page.goto("/");
  await dismissHomeInvitation(page);
  await page.getByTitle(/Local profile/).click();
  await page.getByRole("menuitem", { name: "Sign in to Runium" }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to Runium" });
  await expect(dialog).toBeVisible();
  const google = dialog.getByRole("button", { name: "Continue with Google" });
  if (await google.count()) {
    await expect(google).toBeEnabled();
    await expect(dialog.getByRole("button", { name: "Continue with GitHub" })).toBeEnabled();
  } else {
    await expect(dialog.getByRole("status")).toContainText("Sign-in is unavailable");
  }
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await page.getByTitle(/Local profile/).click();
  await page.getByRole("menuitem", { name: "Edit profile" }).click();
  await expect(page.getByRole("region", { name: "Runium account" })).toBeVisible();
  await page.getByLabel(/Display name/).fill("Guest developer");
  await page.reload();
  await dismissHomeInvitation(page);
  await expect(page.getByLabel(/Display name/)).toHaveValue("Guest developer");
});

test("sign-in dialog fits narrow light and dark screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await dismissHomeInvitation(page);
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page.getByTitle(/Local profile/).click();
    await page.getByRole("menuitem", { name: "Sign in to Runium" }).click();
    const dialog = page.getByRole("dialog", { name: "Sign in to Runium" });
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    await dialog.getByRole("button", { name: "Continue locally" }).click();
  }
});
