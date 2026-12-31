import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Evidence uses the real UI with deterministic provider and companion responses.
async function evidence(page: Page, name: string) {
  const directory = process.env.RUNIUM_VIBE_EVIDENCE;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: directory + "/" + name + ".png" });
}

test("Vibe chat connects, preserves drafts and recovers from rejected credentials", async ({ page }) => {
  let rejectChat = false;
  await installVibeProviderMock(page, route => rejectChat
    ? route.fulfill({ status: 401, json: { error: "The provider rejected this key or denied access to the selected account." } })
    : route.fulfill({ contentType: "text/event-stream", body: vibeEventStream("Here is your response.") }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const input = page.getByLabel("Message Runium");
  await expect(page.getByRole("heading", { name: "What are we building?" })).toBeVisible();
  await page.getByRole("button", { name: "Explain this project" }).click();
  await expect(input).toHaveValue(/Explain how this project is structured/);
  await expect(input).toBeFocused();
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await expect(input).toHaveAttribute("placeholder", "Ask or direct your agent…");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await evidence(page, "01-disconnected");
  await input.fill("Keep this draft");
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await expect(page.locator("dialog.rn-ai-connections")).toBeVisible();
  await evidence(page, "02-connections");
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await expect(page.getByRole("button", { name: "Explain this project" })).toBeVisible();
  await expect(input).toHaveValue("Keep this draft");
  await evidence(page, "03-connected");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Here is your response.");
  await evidence(page, "04-conversation");
  await input.fill("Follow up");
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: /Ollama Cloud/ }).click();
  await page.getByText("Connection management").click();
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await expect(page.getByRole("button", { name: "Reconnect AI" })).toBeVisible();
  await expect(input).toHaveValue("Follow up");
  await evidence(page, "05-disconnected-conversation");
  await page.getByRole("button", { name: "Reconnect AI" }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: "Ollama Cloud" }).click();
  await page.getByLabel("API key", { exact: true }).fill("test-session-key-123");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("button", { name: "Use model", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  rejectChat = true;
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: "Reconnect AI" })).toBeVisible();
  await expect(input).toHaveValue("Follow up");
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Here is your response.");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await evidence(page, "06-authentication-failure");
  await page.getByRole("button", { name: "Reconnect AI" }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: /Ollama Cloud/ }).click();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("button", { name: "Use model", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  rejectChat = false;
  await expect(input).toHaveValue("Follow up");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(2);
});

test("external workspace pairing does not enable chat and onboarding fits narrow screens", async ({ page }) => {
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,authorization", "access-control-allow-methods": "POST,OPTIONS" };
  await page.route("http://127.0.0.1:43127/**", route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ headers, json: path === "/pair"
      ? { token: "a".repeat(64), protocol: 2, expires: Date.now() + 600000 }
      : { agents: [], disconnected: true } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole("heading", { name: "What are we building?" })).toBeVisible();
    const action = page.getByRole("button", { name: "AI Connections", exact: true });
    await expect(action).toBeInViewport();
    const bounds = await action.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
    if (width === 390) await evidence(page, "08-mobile");
  }
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: /External coding agents/ }).click();
  await page.getByRole("button", { name: "Codex" }).click();
  await page.getByText("Use a pairing code instead").click();
  await page.getByLabel("Pairing code", { exact: true }).fill("b".repeat(64));
  await page.getByRole("button", { name: "Review workspace access" }).click();
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(page.getByText("Workspace paired", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await expect(page.getByText(/Connect a conversational AI model to chat here/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await evidence(page, "07-external-agent");
});

test("local companion interruption keeps the conversation and allows rediscovery", async ({ page }) => {
  let interrupted = false;
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type,authorization", "access-control-allow-methods": "POST,OPTIONS" };
  await page.route("http://127.0.0.1:43128/**", route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const path = new URL(route.request().url()).pathname;
    if (path === "/pair") return route.fulfill({ headers, json: { token: "a".repeat(64) } });
    if (path === "/models") return route.fulfill({ headers, json: { version: "test", hardware: {
      platform: "test", architecture: "test", cores: 4, totalMemory: 1000000, freeMemory: 500000, gpu: "unknown"
    }, models: [{ id: "test:1b", capabilities: ["completion"] }] } });
    if (path === "/chat" && interrupted) return route.abort();
    if (path === "/chat") return route.fulfill({ headers, contentType: "application/x-ndjson",
      body: '{"message":{"content":"Local response"}}\n{"done":true}\n' });
    return route.fulfill({ headers, json: {} });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: /Local models/ }).click();
  await page.getByRole("button", { name: "Enter pairing code" }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill("b".repeat(64));
  await page.getByRole("button", { name: "Connect to Ollama" }).click();
  await page.getByLabel("Installed local model").click();
  await page.getByRole("option", { name: /test:1b/ }).click();
  await page.getByRole("button", { name: "Use local model" }).click();
  const input = page.getByLabel("Message Runium");
  await input.fill("First message");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Local response");
  interrupted = true;
  await input.fill("Follow up locally");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: "Reconnect AI" })).toBeVisible();
  await expect(input).toHaveValue("Follow up locally");
  await page.getByRole("button", { name: "Reconnect AI" }).click();
  await page.getByRole("button", { name: /Local models/ }).click();
  await page.getByText("Manage local connection", { exact: true }).click();
  await page.getByRole("button", { name: "Refresh models" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Local response");
});

test("provider switching and reload do not treat saved preferences as a connection", async ({ page }) => {
  await installVibeProviderMock(page);
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Back to connections" }).click();
  await page.getByRole("button", { name: "Google Gemini" }).click();
  await page.getByLabel("API key", { exact: true }).fill("mock-google-key");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("button", { name: "Use model", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByLabel("Message Runium").fill("Draft across reload");
  await page.reload();
  await expect(page.getByRole("heading", { name: "What are we building?" })).toBeVisible({ timeout: 20000 });
  await expect(page.getByLabel("Message Runium")).toHaveValue("Draft across reload");
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: "Google Gemini" }).click();
  await expect(page.getByLabel("API key", { exact: true })).toHaveValue("");
});
