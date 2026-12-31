import { expect, type Page, type Route } from "@playwright/test";

export type VibeChatRequest = { action?: string; provider?: string; model?: string; messages?: { role: string; content: string }[] };

export function vibeEventStream(text: string) {
  const frame = (value: unknown) => `data: ${JSON.stringify(value)}\n\n`;
  return frame({ type: "text", text }) + frame({ type: "usage", inputTokens: 12, outputTokens: 9, totalTokens: 21 }) + frame({ type: "done" });
}

export async function installVibeProviderMock(page: Page, chat?: (route: Route, request: VibeChatRequest) => Promise<unknown> | unknown) {
  await page.route("**/api/vibe", async route => {
    if (route.request().method() !== "POST") return route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ error: "Use POST." }) });
    const request = route.request().postDataJSON() as VibeChatRequest;
    if (request.action === "models") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ models: [
      { id: "qwen3-coder:480b", name: "qwen3-coder:480b" }, { id: "qwen3.5:397b", name: "qwen3.5:397b" },
    ] }) });
    if (request.action === "test") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ tested: true, provider: request.provider, model: request.model }) });
    if (request.action === "chat" && chat) return chat(route, request);
    return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "No deterministic chat response was configured." }) });
  });
}

export async function connectVibe(page: Page, key = "test-session-key-123") {
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: "Ollama Cloud" }).click();
  const input = page.getByLabel("API key", { exact: true });
  await input.fill(key);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByRole("button", { name: "Use model", exact: true })).toBeVisible();
  return key;
}

export async function chooseVibeModel(page: Page, modelName: string) {
  const model = page.getByRole("combobox", { name: "Model" });
  await model.click();
  await page.getByRole("option", { name: modelName, exact: true }).click();
}
