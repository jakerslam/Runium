import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../../api/vibe";

function createRequest(overrides: Partial<IncomingMessage> & { body?: unknown } = {}) {
  return { method: "POST", url: "/api/vibe", headers: { host: "runium.test", origin: "https://runium.test" }, socket: { remoteAddress: "127.0.0.1" }, ...overrides } as IncomingMessage & { body?: unknown };
}

function createResponse() {
  const headers = new Map<string, string>();
  const response = {
    headers, statusCode: 200, body: "", writableEnded: false,
    setHeader: (name: string, value: string) => { headers.set(name.toLowerCase(), value); return response; },
    writeHead: (status: number, values: Record<string, string>) => { response.statusCode = status; for (const [name, value] of Object.entries(values)) headers.set(name.toLowerCase(), value); return response; },
    end: (body?: string) => { response.body = body ?? ""; response.writableEnded = true; return response; },
    on: () => response,
  };
  return response as unknown as ServerResponse & { headers: Map<string, string>; body: string };
}

describe("Vibe bring-your-own-key gateway", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("returns provider capabilities without reporting a server-held credential", async () => {
    const response = createResponse();
    await handler(createRequest({ method: "GET" }), response);
    expect(response.statusCode).toBe(200);
    const payload = JSON.parse(response.body) as { providers: { id: string; credentialMode: string }[]; keyPersistence: string };
    expect(payload.keyPersistence).toBe("none");
    expect(payload.providers.map(provider => provider.id)).toEqual(["openai", "ollama", "google", "anthropic", "openrouter-free", "groq", "openrouter"]);
    expect(payload.providers.every(provider => provider.credentialMode === "bring-your-own-key")).toBe(true);
    expect(response.body).not.toContain("OPENAI_API_KEY");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("blocks FreeAI until personal authorization and billing verification are configured", async () => {
    vi.stubEnv("FREEAI_PERSONAL_CONNECTION_APPROVED", "true");
    vi.stubEnv("FREEAI_FREE_ROUTE_BILLING_VERIFIED", "");
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({ body: { provider: "freeai", action: "models" },
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" } }), response);
    expect(response.statusCode).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("discovers only the documented FreeAI coding route with an explicit free marker", async () => {
    vi.stubEnv("FREEAI_PERSONAL_CONNECTION_APPROVED", "true");
    vi.stubEnv("FREEAI_FREE_ROUTE_BILLING_VERIFIED", "true");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ data: [
      { id: "auto/coding:free", free: true }, { id: "auto/chat:free", free: true }, { id: "paid/model", free: false },
    ] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({ body: { provider: "freeai", action: "models" },
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" } }), response);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://www.freeai.com/api/v1/models");
    expect(JSON.parse(response.body).models).toEqual([{ id: "auto/coding:free", name: "auto/coding:free" }]);
    expect(response.body).not.toContain("fixture-key");
  });

  it("rejects paid FreeAI models even when personal connections are approved", async () => {
    vi.stubEnv("FREEAI_PERSONAL_CONNECTION_APPROVED", "true");
    vi.stubEnv("FREEAI_FREE_ROUTE_BILLING_VERIFIED", "true");
    const response = createResponse();
    await handler(createRequest({ body: { provider: "freeai", action: "test", model: "paid/model" },
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" } }), response);
    expect(response.statusCode).toBe(400);
  });

  it("requires the key through the request header and never echoes it", async () => {
    const response = createResponse();
    await handler(createRequest({ body: { action: "models", provider: "ollama" } }), response);
    expect(response.statusCode).toBe(401);
    expect(response.body).toContain("key is not stored");
  });

  it("loads model IDs from the selected fixed provider origin using the ephemeral key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ models: [
      { id: "qwen3-coder:480b" }, { id: "embedding-model" }, { id: "qwen3-coder:480b" }, { name: "fallback-name" }, null,
    ] }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "test-session-key-123" },
      body: { action: "models", provider: "ollama" },
    }), response);
    expect(response.statusCode).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://ollama.com/v1/models");
    expect((options?.headers as Record<string, string>).Authorization).toBe("Bearer test-session-key-123");
    expect(JSON.parse(response.body).models).toEqual([
      { id: "qwen3-coder:480b", name: "qwen3-coder:480b" },
      { id: "fallback-name", name: "fallback-name" },
    ]);
    expect(response.body).not.toContain("test-session-key-123");
  });

  it("discovers Anthropic models using native authentication", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      data: [{ id: "claude-test", display_name: "Claude Test" }],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({ headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" },
      body: { action: "models", provider: "anthropic" } }), response);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.anthropic.com/v1/models");
    expect((fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>)["x-api-key"]).toBe("fixture-key");
    expect(JSON.parse(response.body).models).toEqual([{ id: "claude-test", name: "Claude Test" }]);
    expect(response.body).not.toContain("fixture-key");
  });

  it("verifies OpenRouter credentials before reading its public catalog", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({ headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" },
      body: { action: "models", provider: "openrouter" } }), response);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://openrouter.ai/api/v1/key");
    expect(response.statusCode).toBe(401);
    expect(response.body).not.toContain("fixture-key");
  });

  it("loads OpenRouter models after verifying the key", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{"data":{"label":"fixture"}}', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"data":[{"id":"provider/model","name":"Fixture","context_length":128000,"supported_parameters":["tools","structured_outputs"]},{"id":"other/model","context_length":-1}]}', { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({ headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "fixture-key" },
      body: { action: "models", provider: "openrouter" } }), response);
    expect(fetchMock.mock.calls.map(call => call[0])).toEqual(["https://openrouter.ai/api/v1/key", "https://openrouter.ai/api/v1/models"]);
    expect(JSON.parse(response.body).models[0].id).toBe("provider/model");
    expect(JSON.parse(response.body).models).toEqual([
      { id: "provider/model", name: "Fixture", contextTokens: 128000, nativeTools: true, structuredOutput: true },
      { id: "other/model", name: "other/model" },
    ]);
    expect(response.body).not.toContain("fixture-key");
  });

  it("loads Gemini text generation models through Google's native model catalogue", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ models: [
      { name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedGenerationMethods: ["generateContent"], inputTokenLimit: 1048576 },
      { name: "models/gemini-embedding-001", displayName: "Gemini Embedding", supportedGenerationMethods: ["embedContent"] },
      { name: "models/gemini-2.5-pro", displayName: "Gemini 2.5 Pro", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemini-2.5-image", displayName: "Gemini Image", supportedGenerationMethods: ["generateContent"] },
      { name: "models/other-model", displayName: "Other", supportedGenerationMethods: ["generateContent"] },
    ] }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "google-session-key-123" },
      body: { action: "models", provider: "google" },
    }), response);
    expect(response.statusCode).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models");
    expect((options?.headers as Record<string, string>)["x-goog-api-key"]).toBe("google-session-key-123");
    expect(JSON.parse(response.body).models).toEqual([
      { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash (gemini-2.5-flash)", inputTokenLimit: 1048576 },
      { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro (gemini-2.5-pro)" },
    ]);
    expect(response.body).not.toContain("google-session-key-123");
  });

  it("explains Google model-list key failures without returning provider payload details", async () => {
    vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ error: {
      code: 400, message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT",
    } }), { status: 400, headers: { "content-type": "application/json" } })));
    const response = createResponse();
    await handler(createRequest({
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "google-session-key-123" },
      body: { action: "models", provider: "google" },
    }), response);
    expect(response.statusCode).toBe(400);
    expect(response.body).toContain("Use a Gemini API key from Google AI Studio");
    expect(response.body).not.toContain("google-session-key-123");
    expect(response.body).not.toContain("API key not valid");
  });

  it("rejects an oversized provider model catalogue before parsing it", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("[" + " ".repeat(1_048_576) + "]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-provider-key": "test-session-key-123" },
      body: { action: "models", provider: "ollama" },
    }), response);
    expect(response.statusCode).toBe(502);
    expect(response.body).not.toContain("test-session-key-123");
  });

  it("includes durable preview storage guidance in OmniRoute coding requests", async () => {
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "http://127.0.0.1:43129");
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "fixture-server-key");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = createResponse();
    await handler(createRequest({
      headers: { host: "runium.test", origin: "https://runium.test", "x-runium-user-session": "a".repeat(40) },
      body: { action: "chat", provider: "omniroute", model: "auto", messages: [{ role: "user", content: "Add persistence" }] },
    }), response);
    const payload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as { messages: { content: string }[] };
    expect(payload.messages[0]?.content).toContain("await window.runiumPreviewStorage.setItem");
    expect(payload.messages[0]?.content).toContain("Native localStorage is unavailable");
  });

  it("rejects cross-origin calls before reading provider credentials", async () => {
    const response = createResponse();
    await handler(createRequest({ headers: { host: "runium.test", origin: "https://attacker.test", "x-runium-provider-key": "test-session-key-123" } }), response);
    expect(response.statusCode).toBe(403);
    expect(response.body).not.toContain("test-session-key-123");
  });

  it("allows only GET and POST", async () => {
    const response = createResponse();
    await handler(createRequest({ method: "PUT" }), response);
    expect(response.statusCode).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, POST");
  });
});
