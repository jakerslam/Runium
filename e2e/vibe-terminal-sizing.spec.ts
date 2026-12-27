import { expect, test } from "@playwright/test";

test("Vibe uses the shared terminal and paints its full prompt after resizing", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Terminal", exact: true }).click();
  const terminal = page.getByRole("region", { name: "Terminal", exact: true });
  await expect(terminal).toBeVisible();
  const host = terminal.locator(".cs-terminal-host");
  await expect(host.locator(".xterm-rows > div").first()).toContainText(":/ $");
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect.poll(async () => host.evaluate(element => {
    const screen = element.querySelector(".xterm-screen");
    return Boolean(screen && screen.getBoundingClientRect().right <= element.getBoundingClientRect().right + 1);
  })).toBe(true);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Terminal", exact: true }).click();
  await expect(host).toBeVisible();
  await expect(host.locator(".xterm-rows > div").first()).toContainText(":/ $");
});
