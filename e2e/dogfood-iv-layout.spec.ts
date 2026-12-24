import { expect, test } from "@playwright/test";

for (const width of [1024, 1280, 1440, 1920, 2560]) {
  test("preview expansion restores the workspace at " + width + "px", async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const advanced = page.getByRole("button", { name: "Advanced Dev" });
    if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
    const slot = page.locator("[data-runium-preview-slot]");
    await expect(slot).toBeVisible();
    const before = await slot.boundingBox();
    const editor = await page.locator(".cm-editor").first().boundingBox();
    expect(before?.width).toBeGreaterThan(0);
    expect(editor?.width).toBeGreaterThan(0);
    await page.screenshot({ path: info.outputPath("workspace-before.png") });
    await page.getByRole("button", { name: "Expand preview" }).click();
    const expanded = page.getByRole("region", { name: "Expanded preview" });
    await expect(expanded).toBeVisible();
    const after = await slot.boundingBox();
    expect(after!.width).toBeGreaterThan(before!.width);
    await expect(page.getByTitle("Runium Preview")).toBeVisible();
    await page.screenshot({ path: info.outputPath("preview-expanded.png") });
    await expanded.getByRole("button", { name: "Return to workspace" }).click();
    await expect(expanded).toHaveCount(0);
    await expect.poll(async () => Math.abs((await slot.boundingBox())!.width - before!.width)).toBeLessThan(3);
    console.log("DOGFOOD_IV_LAYOUT", JSON.stringify({ width, preview: before?.width, editor: editor?.width, expanded: after?.width }));
  });
}
