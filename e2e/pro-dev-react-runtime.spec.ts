import { expect, test } from "@playwright/test";

test("Pro Dev mounts and survives switching views without React hook errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /invalid hook call/i.test(message.text())) errors.push(message.text());
  });
  await page.goto("/workspace");
  for (const view of ["Pro Dev", "Simple Dev", "Pro Dev"]) {
    const button = page.getByRole("button", { name: view, exact: true });
    if (await button.getAttribute("aria-pressed") !== "true") await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    if (view === "Pro Dev") await expect(page.locator(".ly-workbench-canvas .dv-groupview").first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
