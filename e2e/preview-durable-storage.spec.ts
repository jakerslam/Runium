import { expect, test } from "@playwright/test";

test("preview awaits host persistence and rejects failed writes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(`<button id="save">Save</button>
<button id="fail">Exceed quota</button><button id="legacy">Legacy write</button><output id="result"></output>
<script>
const result = document.getElementById("result");
result.textContent = runiumPreviewStorage.getItem("__proto__") || runiumPreviewStorage.getItem("value") || "Empty";
document.getElementById("save").onclick = async () => {
  try {
    await runiumPreviewStorage.setItem("value", "Saved value");
    await runiumPreviewStorage.setItem("__proto__", "Special key restored");
    result.textContent = "Saved value";
  } catch { result.textContent = "Save failed"; }
};
document.getElementById("fail").onclick = async () => {
  try {
    await runiumPreviewStorage.setItem("large", "x".repeat(600000));
    result.textContent = "Unexpected success";
  } catch { result.textContent = "Save failed"; }
};
document.getElementById("legacy").onclick = () => {
  try { localStorage.setItem("value", "Unsafe"); result.textContent = "Unexpected success"; }
  catch (error) { result.textContent = error.message; }
};
</script>`);
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "Save", exact: true }).click();
  await expect(preview.getByText("Saved value")).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByText("Special key restored")).toBeVisible();
  await preview.getByRole("button", { name: "Legacy write" }).click();
  await expect(preview.getByText("Preview storage writes require await runiumPreviewStorage methods.")).toBeVisible();
  // The application reports success only after the host write has returned.
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByText("Special key restored")).toBeVisible();
  await preview.getByRole("button", { name: "Exceed quota" }).click();
  await expect(preview.getByText("Save failed")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(preview.getByText("Special key restored")).toBeVisible();
});

test("a stale preview cannot overwrite another tab's acknowledged storage", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(`<button id="save">Save</button><output id="result"></output>
<script>
document.getElementById("save").onclick = async () => {
  try { await runiumPreviewStorage.setItem("draft", "saved"); document.getElementById("result").textContent = "Saved"; }
  catch (error) { document.getElementById("result").textContent = error.message; }
};
</script>`);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  const second = await context.newPage();
  try {
    await second.setViewportSize({ width: 390, height: 844 });
    await second.goto("/workspace");
    await second.getByRole("button", { name: "Simple Dev", exact: true }).click();
    for (const tab of [page, second]) {
      await tab.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
      await tab.getByRole("button", { name: "Run", exact: true }).click();
      await tab.frameLocator('iframe[title="Runium Preview"]').getByRole("button", { name: "Save" }).waitFor();
    }
    const firstPreview = page.frameLocator('iframe[title="Runium Preview"]');
    const secondPreview = second.frameLocator('iframe[title="Runium Preview"]');
    await firstPreview.getByRole("button", { name: "Save" }).click();
    await expect(firstPreview.getByText("Saved", { exact: true })).toBeVisible();
    await secondPreview.getByRole("button", { name: "Save" }).click();
    await expect(secondPreview.getByText("Preview data changed in another window. Reload the preview before saving.")).toBeVisible();
  } finally { await second.close(); }
});
