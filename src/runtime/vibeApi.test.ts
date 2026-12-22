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
    end: (body?: string) => { response.body = body ?? ""; response.writableEnded = true; return response; },
    on: () => response,
  };
  return response as unknown as ServerResponse & { headers: Map<string, string>; body: string };
}

describe("Vibe bring-your-own-key gateway", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("returns provider capabilities without reporting a server-held credential", async () => {
    const response = createResponse();
    await handler(createRequest({ method: "GET" }), response);
    expect(response.statusCode).toBe(200);
    const payload = JSON.parse(response.body) as { providers: { id: string; credentialMode: string }[]; keyPersistence: string };
    expect(payload.keyPersistence).toBe("none");
    expect(payload.providers.map(provider => provider.id)).toEqual(["openai", "ollama"]);
    expect(payload.providers.every(provider => provider.credentialMode === "bring-your-own-key")).toBe(true);
    expect(response.body).not.toContain("OPENAI_API_KEY");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("requires the key through the request header and never echoes it", async () => {
    const response = createResponse();
    await handler(createRequest({ body: { action: "models", provider: "ollama" } }), response);
    expect(response.statusCode).toBe(401);
    expect(response.body).toContain("key is not stored");
  });

  it("loads model IDs from the selected fixed provider origin using the ephemeral key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ data: [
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
