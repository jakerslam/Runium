import { expect, test, type Page } from "@playwright/test";

async function openConnections(page: Page) {
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  return page.getByRole("dialog", { name: "AI Connections" });
}

test("connection methods preserve drafts and guide each client", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  const api = dialog.getByRole("tab", { name: "API Key" });
  await api.focus();
  await page.keyboard.press("ArrowRight");
  await expect(dialog.getByRole("tab", { name: "External Agent" })).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Authorize workspace" })).toBeDisabled();
  await expect(dialog.getByLabel("Loopback port")).toBeHidden();
  await dialog.getByRole("button", { name: "Claude Code" }).click();
  await dialog.getByText("Set up the companion").click();
  await expect(dialog.getByText("claude mcp add --transport stdio runium -- runium-mcp stdio")).toBeVisible();
  await dialog.getByRole("button", { name: "Copy Configure Claude Code" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("claude mcp add");
  await dialog.getByRole("button", { name: "Other MCP" }).click();
  await expect(dialog.getByText(/"command": "runium-mcp"/)).toBeVisible();
  await dialog.getByText("Advanced settings").click();
  await expect(dialog.getByLabel("Loopback port")).toHaveValue("43127");
  await dialog.getByRole("combobox", { name: "Project permissions" }).click();
  await page.getByRole("option", { name: "Development session" }).click();
  await dialog.getByText("View capabilities").click();
  await expect(dialog.getByText("build_project", { exact: true })).toBeVisible();
  await dialog.getByRole("textbox", { name: "Pairing code", exact: true }).fill("short");
  await expect(dialog.getByText(/complete 64 character code/)).toBeVisible();
  await api.click();
  await dialog.getByRole("combobox", { name: "Provider" }).click();
  await page.getByRole("option", { name: "Google Gemini" }).click();
  await dialog.getByLabel("Google AI Studio API key").fill("local-draft-key");
  await dialog.getByRole("tab", { name: "External Agent" }).click();
  await expect(dialog.getByRole("textbox", { name: "Pairing code", exact: true })).toHaveValue("short");
  await api.click();
  await expect(dialog.getByLabel("Google AI Studio API key")).toHaveValue("local-draft-key");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Project Options" })).toBeFocused();
});

test("failed pairing explains recovery and preserves the code", async ({ page }) => {
  await page.route("http://127.0.0.1:43127/**", route => route.fulfill({
    status: route.request().method() === "OPTIONS" ? 204 : 403,
    headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" },
    contentType: "application/json", body: JSON.stringify({ error: "Invalid or expired pairing code" }),
  }));
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByRole("tab", { name: "External Agent" }).click();
  const code = dialog.getByRole("textbox", { name: "Pairing code", exact: true });
  await code.fill("a".repeat(64));
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByRole("alert")).toContainText("fresh code");
  await expect(code).toHaveValue("a".repeat(64));
});

test("connection dialog fits narrow and short viewports", async ({ page }) => {
  await page.goto("/workspace");
  for (const [width, height] of [[320, 568], [390, 844], [480, 640], [768, 600], [1024, 480], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: width!, height: height! });
    const dialog = await openConnections(page);
    await dialog.getByRole("tab", { name: "External Agent" }).click();
    await dialog.getByText("Set up the companion").click();
    const bounds = await dialog.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width! + 1);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height! + 1);
    await expect(dialog.getByRole("button", { name: "Authorize workspace" })).toBeInViewport();
    await dialog.getByRole("button", { name: "Close AI Connections" }).click();
  }
});

test("an in progress pairing can be cancelled", async ({ page }) => {
  let release = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route("http://127.0.0.1:43127/**", async route => {
    if (new URL(route.request().url()).pathname === "/discover" && route.request().method() !== "OPTIONS")
      return route.fulfill({ status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" } });
      return;
    }
    await pending;
    await route.abort().catch(() => {});
  });
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByLabel("Pairing code", { exact: true }).fill("a".repeat(64));
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await dialog.getByRole("button", { name: "Cancel connection" }).click();
  await expect(dialog.getByRole("alert")).toContainText("cancelled");
  release();
});
