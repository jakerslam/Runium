import { expect, test } from "@playwright/test";
import { resolve } from "node:path";

test.use({ isMobile: true, hasTouch: true });

// The ZIP was exported from the visible editor during the mobile playtest.
for (const viewport of [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 844, height: 390 }
]) {
  test(`mobile expense tracker import and recovery ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/workspace");
    let interactions = 0;
    const act = async (action: () => Promise<unknown>) => { await action(); interactions++; };
    await act(() => page.getByRole("button", { name: "Project Options" }).click());
    const chooserPromise = page.waitForEvent("filechooser");
    await act(() => page.getByRole("button", { name: "Import project" }).click());
    const chooser = await chooserPromise;
    await act(() => chooser.setFiles(resolve("docs/quality/evidence/mobile-dogfood/pocket-ledger-durable.zip")));
    await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("pocket-ledger", { timeout: 15000 });
    await act(() => page.getByRole("button", { name: "Simple Dev", exact: true }).click());
    const split = page.getByRole("button", { name: "Split", exact: true });
    const layout = page.getByRole("button", { name: /Workspace layout:/ });
    await expect(split.or(layout)).toBeVisible({ timeout: 15000 });
    if (await split.isVisible()) await act(() => split.click());
    else {
      await act(() => layout.click());
      await act(() => page.getByText("Split", { exact: true }).click());
    }
    await act(() => page.getByRole("button", { name: "Run", exact: true }).click());
    const preview = page.frameLocator('iframe[title="Runium Preview"]');
    await expect(preview.getByText("$0.00", { exact: true })).toBeVisible();
    const started = Date.now();
    await act(() => preview.getByLabel("Memo").fill("Train"));
    await act(() => preview.getByLabel("Amount").fill("12.50"));
    await act(() => preview.getByLabel("Category").selectOption("Travel"));
    await act(() => preview.getByRole("button", { name: "Save transaction" }).click());
    await expect(preview.getByText("-$12.50", { exact: true })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Preview data saved · update 1" })).toBeVisible();
    await act(() => preview.getByRole("button", { name: "Edit" }).click());
    await act(() => preview.getByLabel("Amount").fill("15"));
    await act(() => preview.getByRole("button", { name: "Save transaction" }).click());
    await expect(preview.getByText("-$15.00", { exact: true })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Preview data saved · update 2" })).toBeVisible();
    await act(() => page.reload());
    await act(() => page.getByRole("button", { name: "Simple Dev", exact: true }).click());
    const previewTab = page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" });
    await expect(previewTab).toBeVisible({ timeout: 15000 });
    await act(() => previewTab.click());
    await act(() => page.getByRole("button", { name: "Run", exact: true }).click());
    await expect(preview.getByText("Train · Travel · $15.00")).toBeVisible();
    await act(() => preview.getByRole("button", { name: "Delete" }).click());
    await expect(preview.getByText("$0.00", { exact: true })).toBeVisible();
    testInfo.annotations.push({ type: "measurement", description: `${interactions} UI commands; transaction and reload replay ${Date.now() - started} ms. Fill commands represent fields, not character taps.` });
  });
}

test("mobile preview reports a readable script error", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  const html = page.getByRole("textbox", { name: "Code editor index.html" });
  await html.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('<script src="script.js"></script>');
  await page.getByRole("button", { name: "script.js", exact: true }).first().click();
  const editor = page.getByRole("textbox", { name: "Code editor script.js" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('throw new Error("Mobile replay");');
  const consoleTab = page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Console" });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  if (await consoleTab.isVisible()) {
    if (await consoleTab.getAttribute("aria-expanded") !== "true") await consoleTab.click();
  } else await page.getByRole("button", { name: "Console", exact: true }).click();
  await expect(page.getByRole("log", { name: "Preview console messages" }).locator(".cp-console-entry").filter({ hasText: "Error: Mobile replay" }).first()).toBeVisible();
  await expect(page.locator(".cp-console-entry").filter({ hasText: "data:text/javascript" })).toHaveCount(0);
});

test("preview forms can handle submit without navigating outside the sandbox", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let requests = 0;
  await page.route("https://example.invalid/**", route => { requests++; return route.abort(); });
  await page.goto("/workspace");
  const editor = page.getByRole("textbox", { name: "Code editor index.html" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('<form action="https://example.invalid/submit"><button>Send</button></form>');
  await page.getByRole("navigation", { name: "Simple Dev surfaces" }).getByRole("button", { name: "Preview" }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await preview.getByRole("button", { name: "Send" }).click();
  await expect(preview.getByRole("button", { name: "Send" })).toBeVisible();
  expect(requests).toBe(0);
  await expect(page.locator('iframe[title="Runium Preview"]')).toHaveAttribute("sandbox", "allow-scripts allow-forms");
  await expect(preview.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute("content", "form-action 'none'");
});
