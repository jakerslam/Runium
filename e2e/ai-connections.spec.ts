import { expect, test, type Page } from "@playwright/test";

async function openConnections(page: Page) {
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  return page.locator("dialog.rn-ai-connections");
}

test("provider setup validates without inference and reuses the session", async ({ page }) => {
  const actions: string[] = [];
  let availabilityRequests = 0;
  let fail = true;
  await page.route("**/api/vibe", route => {
    if (route.request().method() === "GET") {
      availabilityRequests++;
      return route.fulfill({ json: { providers: [], keyPersistence: "none" } });
    }
    expect(route.request().method()).toBe("POST");
    actions.push(route.request().postDataJSON().action);
    return route.fulfill(fail ? { status: 401, json: { error: "Invalid API key" } } :
      { json: { models: [{ id: "fixture", name: "Fixture model", inputTokenLimit: 1048576 }] } });
  });
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await expect(dialog.getByRole("heading", { name: "Connect to Runium" })).toBeVisible();
  await dialog.getByRole("button", { name: /AI models/ }).click();
  await dialog.getByRole("button", { name: "Google Gemini" }).click();
  const key = dialog.getByLabel("API key", { exact: true });
  await key.fill("fixture-secret");
  await dialog.getByRole("button", { name: "Show API key" }).click();
  await expect(key).toHaveAttribute("type", "text");
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Invalid API key");
  await expect(key).toHaveValue("fixture-secret");
  fail = false;
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog.getByRole("combobox", { name: "Select model" })).toBeVisible();
  await expect(dialog.getByText(/input tokens maximum.*text streaming only/)).toBeVisible();
  await dialog.getByRole("button", { name: "Use model" }).click();
  await expect(dialog).toBeHidden();
  expect(availabilityRequests).toBeGreaterThan(0);
  expect(actions).toEqual(["models", "models"]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fixture-secret");
  const reopened = await openConnections(page);
  await reopened.getByRole("button", { name: /AI models/ }).click();
  await expect(reopened.getByRole("heading", { name: "Connected providers" })).toBeVisible();
  await reopened.getByRole("combobox", { name: "Select a connected model" }).click();
  await page.getByRole("option", { name: /Fixture model/ }).click();
  await expect(reopened).toBeHidden();
});

test("agent authorization remains explicit and pairing failures retain input", async ({ page }) => {
  await page.route("http://127.0.0.1:43127/**", route => route.fulfill({
    status: route.request().method() === "OPTIONS" ? 204 : 403,
    headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" },
    contentType: "application/json", body: JSON.stringify({ error: "Invalid or expired pairing code" }),
  }));
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByRole("button", { name: /External coding agents/ }).click();
  await dialog.getByRole("button", { name: "Claude Code" }).click();
  await dialog.getByText("Use a pairing code instead").click();
  const code = dialog.getByLabel("Pairing code", { exact: true });
  await code.fill("a".repeat(64));
  await dialog.getByRole("button", { name: "Review workspace access" }).click();
  await expect(dialog.getByRole("combobox", { name: "Project permissions" })).toContainText("Read only");
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByRole("alert")).toContainText("fresh code");
  await dialog.getByRole("button", { name: "Back to connections" }).click();
  await dialog.getByText("Use a pairing code instead").click();
  await expect(code).toHaveValue("a".repeat(64));
});

test("MCP configuration is contextual and never connects on import", async ({ page }) => {
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByRole("button", { name: /MCP tools/ }).click();
  await expect(dialog.getByLabel("Server URL")).toHaveCount(0);
  await dialog.getByRole("button", { name: /Import configuration/ }).click();
  await dialog.getByLabel("MCP configuration JSON").fill('{"mcpServers":{"example":{"url":"https://example.com/mcp"}}}');
  await dialog.getByRole("button", { name: "Review configuration" }).click();
  await expect(dialog.getByLabel("Server URL")).toHaveValue("https://example.com/mcp");
  await expect(dialog.getByRole("button", { name: "Connect", exact: true })).toBeEnabled();
});

for (const theme of ["light", "dark"] as const) {
  test(`guided connection fits narrow screens in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/workspace");
    const dialog = await openConnections(page);
    await dialog.getByRole("button", { name: /Local models/ }).click();
    await dialog.getByRole("button", { name: "Enter pairing code" }).click();
    await expect(dialog.getByLabel("Pairing code")).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(321);
    expect(box!.y + box!.height).toBeLessThanOrEqual(569);
    await dialog.getByRole("button", { name: "Close AI Connections" }).click();
    await expect(dialog).toBeHidden();
  });
}

test("Antigravity setup and closing return to connection root", async ({ page }) => {
  await page.goto("/workspace");
  const dialog = await openConnections(page);
  await dialog.getByRole("button", { name: /External coding agents/ }).click();
  await dialog.getByRole("button", { name: "Antigravity" }).click();
  await dialog.getByText("Set up the companion").click();
  await expect(dialog.getByText(/\.gemini\/config\/mcp_config\.json/)).toBeVisible();
  await expect(dialog.getByText(/"runium-mcp"/)).toBeVisible();
  await dialog.getByRole("button", { name: "Close AI Connections" }).click();
  const reopened = await openConnections(page);
  await expect(reopened.getByRole("heading", { name: "Connect to Runium" })).toBeVisible();
  await expect(reopened.getByRole("button", { name: /External coding agents/ })).toBeVisible();
});
