import { describe, expect, it } from "vitest";
import { freeRouterRequest } from "../../api/freeRouter";

describe("OpenRouter free routing", () => {
  it("rejects paid models and pins the price ceiling", () => {
    expect(() => freeRouterRequest(JSON.stringify({ model: "vendor/model" }))).toThrow();
    const result = JSON.parse(freeRouterRequest(JSON.stringify({
      model: "openrouter/free", provider: { max_price: { prompt: 10 } },
      models: ["paid/model"], plugins: [{ id: "web" }], stream: true,
    })));
    expect(result.provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0, image: 0 });
    expect(result.models).toBeUndefined();
    expect(result.plugins).toBeUndefined();
    expect(result.stream).toBe(true);
  });
  it("accepts named free variants", () => {
    expect(JSON.parse(freeRouterRequest('{"model":"vendor/model:free"}')).model).toBe("vendor/model:free");
  });
});

it("applies the ceiling to the actual OpenAI SDK request", async () => {
  const { createOpenAI } = await import("@ai-sdk/openai");
  const { generateText } = await import("ai");
  const { freeRouterFetch } = await import("../../api/freeRouter");
  const { vi } = await import("vitest");
  const transport = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    const payload = JSON.parse(String(init?.body));
    expect(payload.model).toBe("openrouter/free");
    expect(payload.provider.max_price.prompt).toBe(0);
    return new Response(JSON.stringify({
      id: "fixture", object: "chat.completion", created: 1, model: "openrouter/free",
      choices: [{ index: 0, message: { role: "assistant", content: "OK" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 2, completion_tokens: 1, total_tokens: 3 },
    }), { headers: { "content-type": "application/json" } });
  });
  vi.stubGlobal("fetch", transport);
  try {
    const model = createOpenAI({ apiKey: "fixture-key", baseURL: "https://openrouter.ai/api/v1", fetch: freeRouterFetch }).chat("openrouter/free" as never);
    expect((await generateText({ model, prompt: "Say OK", maxRetries: 0 })).text).toBe("OK");
    expect(transport).toHaveBeenCalledOnce();
  } finally { vi.unstubAllGlobals(); }
});
