import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../../api/vibe";

function createRequest(overrides: Partial<IncomingMessage> = {}) {
  return { method: "POST", url: "/api/vibe", headers: { host: "runium.test", origin: "https://runium.test" }, socket: { remoteAddress: "127.0.0.1" }, ...overrides } as IncomingMessage;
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

describe("Vibe server provider gateway", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("does not return or persist a client-side key when no server provider secret is configured", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const response = createResponse();
    await handler(createRequest() as IncomingMessage & { body?: unknown }, response);
    expect(response.statusCode).toBe(503);
    expect(response.body).toContain("not configured");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns only the provider configuration state to a same-origin GET", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const response = createResponse();
    await handler(createRequest({ method: "GET" }), response);
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({ configured: false, models: ["gpt-4.1-mini", "gpt-4.1", "o4-mini"] });
    expect(response.body).not.toContain("OPENAI_API_KEY");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("allows only GET and POST", async () => {
    const response = createResponse();
    await handler(createRequest({ method: "PUT" }), response);
    expect(response.statusCode).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, POST");
  });

  it("rejects cross-origin calls before reading provider credentials", async () => {
    const response = createResponse();
    await handler(createRequest({ headers: { host: "runium.test", origin: "https://attacker.test" } }), response);
    expect(response.statusCode).toBe(403);
  });
});
