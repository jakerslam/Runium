import { expect, test } from "@playwright/test";

test("discovery offers local approval and preserves individual permission controls", async ({ page }) => {
  let granted = false;
  let request: Record<string, unknown> | undefined;
  await page.route("http://127.0.0.1:43127/**", async route => {
    const endpoint = new URL(route.request().url()).pathname;
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const data = endpoint === "/discover" ? { service: "runium-companion", protocolVersion: 2, version: "0.5.0",
      instanceId: "a".repeat(32), capabilities: ["external-agents", "terminal-approval"] } :
      endpoint === "/connection-request" ? (request = route.request().postDataJSON(), { state: "pending" }) :
      endpoint === "/connection-result" ? { state: "approved", token: "b".repeat(64), expires: Date.now() + 3600000, protocol: 2 } :
      endpoint === "/poll" ? { request: null, agents: [{ id: "agent-one", name: "Codex", mode: granted ? "read" : null, createdAt: Date.now(), lastActivity: 0 }] } :
      endpoint === "/grant" ? (granted = true, { ok: true }) : { ok: true };
    return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify(data) });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  const dialog = page.locator("dialog.rn-ai-connections");
  await dialog.getByRole("button", { name: /External coding agents/ }).click();
  await dialog.getByRole("button", { name: "Codex" }).click();
  await expect(dialog.getByText("Companion available")).toBeVisible();
  await expect(dialog.getByLabel("Pairing code", { exact: true })).toBeHidden();
  await dialog.getByRole("button", { name: "Review workspace access" }).click();
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByText("Workspace paired", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Authorize agent" })).toBeVisible();
  expect(request).toMatchObject({ instanceId: "a".repeat(32), mode: "read", key: expect.stringMatching(/^[a-f0-9]{64}$/) });
  await dialog.getByRole("button", { name: "Authorize agent" }).click();
  await expect(dialog.getByRole("button", { name: "Revoke access" })).toBeVisible();
});
