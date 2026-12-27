import { expect, test, type Locator } from "@playwright/test";

async function expectVisibleImage(mark: Locator) {
  await expect(mark).toBeVisible();
  await expect.poll(() => mark.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const hasPixels = await mark.evaluate((image: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0, 48, 48);
    return context.getImageData(0, 0, 48, 48).data.some((value, index) => index % 4 === 3 && value > 0);
  });
  expect(hasPixels).toBe(true);
}

for (const theme of ["light", "dark"] as const) {
  test(`connection brand marks render in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    const dialog = page.locator("dialog.rn-ai-connections");
    await dialog.getByRole("button", { name: /AI models/ }).click();
    await expectVisibleImage(dialog.getByRole("button", { name: "Google Gemini" }).locator("img"));
    const ollama = dialog.getByRole("button", { name: "Ollama" }).locator(".is-ollama");
    await expect(ollama).toBeVisible();
    expect(await ollama.evaluate(el => getComputedStyle(el).maskImage)).toContain("url(");
    await dialog.getByRole("button", { name: "Back to connections" }).click();
    await dialog.getByRole("button", { name: /External coding agents/ }).click();
    await expectVisibleImage(dialog.getByRole("button", { name: "Antigravity" }).locator("img"));
  });
}
