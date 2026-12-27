import { expect, test } from "@playwright/test";

test("GitHub account is reused for searchable repository discovery", async ({ page }) => {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS", "access-control-allow-headers": "*" };
  await page.route("https://api.github.com/**", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ headers, json: path === "/user" ? { login: "fixture-user" } : [
      { full_name: "fixture/site", name: "site", private: false, language: "TypeScript", updated_at: "", default_branch: "main" },
      { full_name: "fixture/docs", name: "docs", private: true, language: "Markdown", updated_at: "", default_branch: "main" },
    ] });
  });
  await page.goto("/#/home/github");
  await page.getByText("Connect GitHub", { exact: true }).click();
  await page.getByLabel("GitHub token").fill("fixture-token");
  await page.getByRole("button", { name: "Verify and connect" }).click();
  await expect(page.getByText("Connected as fixture-user")).toBeVisible();
  await page.getByLabel("Search repositories").fill("site");
  await expect(page.getByText("fixture/site")).toBeVisible();
  await expect(page.getByText("fixture/docs")).toBeHidden();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fixture-token");
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByLabel("Search repositories")).toBeHidden();
});

test("MCP discovery requires approval before a tool call", async ({ page }) => {
  let calls = 0;
  const headers = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, DELETE, OPTIONS", "access-control-allow-headers": "*" };
  await page.route("https://example.com/mcp", async route => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (req.method() !== "POST") return route.fulfill({ status: 405, headers });
    const data = req.postDataJSON() as { id?: number; method: string };
    if (data.id === undefined) return route.fulfill({ status: 202, headers });
    let result: unknown = {};
    if (data.method === "initialize") result = { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "Fixture server", version: "1" } };
    if (data.method === "tools/list") result = { tools: [{ name: "lookup", description: "Fixture lookup", inputSchema: { type: "object" } }] };
    if (data.method === "tools/call") {
      calls++;
      result = calls === 2
        ? { isError: true, content: [{ type: "text", text: "Repository not found fixture-secret" }] }
        : { content: [{ type: "text", text: "Fixture result fixture-secret" }] };
    }
    return route.fulfill({ headers, json: { jsonrpc: "2.0", id: data.id, result } });
  });
  await page.goto("/workspace?connect=tools");
  const dialog = page.locator("dialog.rn-ai-connections");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Custom MCP server/ }).click();
  await dialog.getByLabel("Server URL").fill("https://example.com/mcp");
  await dialog.getByLabel("Bearer token (optional)").fill("fixture-secret");
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await dialog.getByText("Available tools").click();
  await dialog.getByRole("button", { name: "lookup" }).click();
  expect(calls).toBe(0);
  await dialog.getByRole("button", { name: "Review tool call" }).click();
  await dialog.getByRole("button", { name: "Approve and run" }).click();
  await expect(dialog.getByText(/Fixture result/)).toBeVisible();
  await expect(dialog.locator(".rn-mcp-tool-card pre").last()).not.toContainText("fixture-secret");
  expect(calls).toBe(1);
  await dialog.getByRole("button", { name: "Review tool call" }).click();
  await dialog.getByRole("button", { name: "Approve and run" }).click();
  await expect(dialog.getByText(/The server reported a tool error/)).toBeVisible();
  await expect(dialog.getByText(/Repository not found/)).not.toContainText("fixture-secret");
  await expect(dialog.getByRole("button", { name: "Add result to Vibe draft" })).toBeHidden();
  await dialog.getByRole("button", { name: "Review tool call" }).click();
  await dialog.getByRole("button", { name: "Approve and run" }).click();
  await expect(dialog.getByText(/Fixture result/)).toBeVisible();
  expect(calls).toBe(3);
  await dialog.getByRole("button", { name: "Disconnect" }).click();
});

test("provider directory opens contextual setup", async ({ page }) => {
  await page.goto("/#/home/integrations");
  await page.getByRole("link", { name: /Choose provider/ }).click();
  await page.getByRole("button", { name: "Anthropic" }).click();
  const dialog = page.locator("dialog.rn-ai-connections");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("API key", { exact: true })).toBeVisible();
});

test("Cursor setup provides a copyable project-safe configuration", async ({ page }) => {
  await page.goto("/workspace?connect=agent");
  const dialog = page.locator("dialog.rn-ai-connections");
  await dialog.getByRole("button", { name: "Cursor" }).click();
  await dialog.getByText("Configure Cursor").count();
  await dialog.getByText("Set up the companion").click();
  await expect(dialog.getByText(/Merge the server entry/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copy Configure Cursor" })).toBeVisible();
  await expect(dialog.locator("pre").filter({ hasText: '"mcpServers"' })).toContainText('"runium-mcp"');
});
