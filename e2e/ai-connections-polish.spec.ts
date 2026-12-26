import { expect, test, type Page } from "@playwright/test";

async function openConnections(page: Page) {
  const options = page.getByRole("button", { name: "Project Options" });
  await options.click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  return page.getByRole("dialog", { name: "AI Connections" });
}

for (const theme of ["dark", "light"]) {
  test(`connection methods share a single row at responsive widths in ${theme} mode`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(theme => {
      localStorage.setItem("lycium.code-studio.playground.preferences.v1", JSON.stringify({ editorTheme: theme }));
    }, theme);
    await page.goto("/workspace");
    for (const width of [320, 375, 390, 480, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 500 ? 700 : 900 });
      const dialog = await openConnections(page);
      const tabs = dialog.getByRole("tab");
      await expect(tabs).toHaveCount(4);
      const boxes = await Promise.all([0, 1, 2, 3].map(i => tabs.nth(i).boundingBox()));
      expect(new Set(boxes.map(box => Math.round(box!.y))).size).toBe(1);
      expect(Math.max(...boxes.map(box => box!.width)) - Math.min(...boxes.map(box => box!.width))).toBeLessThan(2);
      for (const name of ["Local AI", "API Key", "External Agent", "MCP Tools"]) {
        await dialog.getByRole("tab", { name }).click();
        await expect(dialog.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");
        const panel = dialog.locator(".rn-ai-panel");
        const metrics = await panel.evaluate(el => ({ overflow: el.scrollWidth - el.clientWidth, height: el.clientHeight }));
        expect(metrics.overflow).toBeLessThanOrEqual(1);
        expect(metrics.height).toBeGreaterThan(50);
        await dialog.locator("footer").scrollIntoViewIfNeeded();
        await expect(dialog.getByRole("button", { name: "Cancel" })).toBeInViewport();
      }
      await dialog.getByRole("tab", { name: "External Agent" }).click();
      await dialog.getByText("View capabilities").click();
      await dialog.getByText("list_files", { exact: true }).scrollIntoViewIfNeeded();
      await expect(dialog.getByText("list_files", { exact: true })).toBeInViewport();
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();
    }
  });
}

test("API key visibility, validation, recovery and session-only credentials", async ({ page }) => {
  let fail = true;
  await page.route("**/api/vibe", route => route.fulfill(fail
    ? { status: 401, json: { error: "Invalid API key" } }
    : { json: { models: [{ id: "fixture-model", name: "Fixture model" }] } }));
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByRole("tab", { name: "API Key" }).click();
  const key = dialog.getByLabel(/^(OpenAI|Ollama|Google AI Studio) API key$/);
  await expect(dialog.getByRole("button", { name: "Connect provider" })).toBeDisabled();
  await key.fill("fixture-secret");
  await expect(key).toHaveAttribute("type", "password");
  await dialog.getByRole("button", { name: "Show API key" }).click();
  await expect(key).toHaveAttribute("type", "text");
  await dialog.getByRole("button", { name: "Hide API key" }).click();
  await dialog.getByRole("button", { name: "Connect provider" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Invalid API key");
  fail = false;
  await dialog.getByRole("button", { name: "Connect provider" }).click();
  await expect(dialog.getByLabel("Model to test")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fixture-secret");
  await dialog.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(dialog.getByLabel(/^(OpenAI|Ollama|Google AI Studio) API key$/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Project Options" })).toBeFocused();
  const reopened = await openConnections(page);
  await expect(reopened.getByRole("tab", { name: "API Key" })).toHaveAttribute("aria-selected", "true");
});

test("local setup and agent authorization expose relevant actions", async ({ page }) => {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,authorization", "access-control-allow-methods": "POST,OPTIONS" };
  await page.route("http://127.0.0.1:43127/**", route => route.fulfill(route.request().method() === "OPTIONS"
    ? { status: 204, headers } : { headers, json: new URL(route.request().url()).pathname === "/pair"
      ? { token: "a".repeat(64), expires: Date.now() + 600000, protocol: 2 } : {} }));
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  const local = dialog.getByRole("tab", { name: "Local AI" });
  await local.focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("tab", { name: "API Key" })).toBeFocused();
  await page.keyboard.press("Home");
  await dialog.getByText("Install and start Ollama").click();
  await expect(dialog.getByRole("link", { name: /Download Ollama/ })).toBeVisible();
  await dialog.getByText("Set up Runium Companion").click();
  await expect(dialog.getByText("runium-mcp local-ai", { exact: true })).toBeVisible();
  await dialog.getByLabel("Local AI pairing code").fill("bad");
  await expect(dialog.getByRole("button", { name: "Connect to Ollama" })).toBeDisabled();
  await expect(dialog.getByText(/complete 64-character/)).toBeVisible();
  await dialog.getByRole("tab", { name: "External Agent" }).click();
  await expect(dialog.getByRole("button", { name: "Codex" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Claude Code" }).click();
  await dialog.getByText("Set up the companion").click();
  await expect(dialog.getByText(/claude mcp add --transport stdio/)).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Project permissions" })).toHaveText("Read only");
  await dialog.getByLabel("Pairing code", { exact: true }).fill("b".repeat(64));
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByText("Workspace paired", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Done" })).toBeVisible();
  await dialog.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Authorize workspace" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
});
