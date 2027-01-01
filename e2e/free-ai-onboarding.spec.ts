import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("personal free routing connects through the OpenRouter authorization callback", async ({ page, context }) => {
  // Provider consent and inference are fixtures. No external account is used.
  await context.route("https://openrouter.ai/auth?**", async route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    const callback = new URL(url.searchParams.get("callback_url")!);
    callback.searchParams.set("code", "fixture-code");
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });
  await context.route("https://openrouter.ai/api/v1/auth/keys", route => route.fulfill({
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" },
    json: { key: "fixture-personal-key" },
  }));
  await page.route("**/api/vibe", async route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { providers: [] } });
    const body = route.request().postDataJSON();
    if (body.action === "models") {
      expect(body.provider).toBe("openrouter-free");
      return route.fulfill({ json: { models: [{ id: "openrouter/free", name: "Automatic free routing" }] } });
    }
    if (body.action === "chat") return route.fulfill({ contentType: "text/event-stream",
      body: 'data: {"type":"text","text":"Fixture response"}\n\ndata: {"type":"done"}\n\n' });
    return route.fulfill({ status: 400, json: { error: "Unexpected action" } });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: /AI models/ }).click();
  await page.getByRole("button", { name: /OpenRouter Free/ }).click();
  if (process.env.RUNIUM_FREE_AI_EVIDENCE) {
    await mkdir(process.env.RUNIUM_FREE_AI_EVIDENCE, { recursive: true });
    await page.screenshot({ path: process.env.RUNIUM_FREE_AI_EVIDENCE + "/openrouter-personal-setup.png" });
  }
  await page.getByRole("button", { name: "Connect with OpenRouter" }).click();
  await expect(page.getByRole("button", { name: "Use model" })).toBeVisible();
  await page.getByRole("button", { name: "Use model" }).click();
  await page.getByLabel("Message Runium").fill("Build a small page");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Fixture response");
});
