import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { handleOmniRoute, isOmniRouteConfigured, isOmniRouteAvailable } from "../../api/omniroute";

function response() {
  const result = {
    status: 0, body: "", headersSent: false, destroyed: false,
    writeHead(status: number) { result.status = status; result.headersSent = true; },
    write(chunk: string) { result.body += chunk; },
    end(chunk = "") { result.body += chunk; },
    on() {},
  };
  return result;
}
function request(token?: string) {
  return { headers: { "x-runium-user-session": token } } as unknown as IncomingMessage;
}
describe("OmniRoute proxy", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("advertises only a reachable gateway accepting the application key", async () => {
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "https://gateway.example");
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "server-only");
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ inferenceEnabled: true }))
      .mockResolvedValueOnce(Response.json({ inferenceEnabled: false }))
      .mockResolvedValueOnce(new Response(null, { status: 401 })).mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetcher);
    expect(await isOmniRouteAvailable()).toBe(true);
    expect(fetcher).toHaveBeenCalledWith("https://gateway.example/ready", expect.objectContaining({ headers: { authorization: "Bearer server-only" }, redirect: "error" }));
    expect(await isOmniRouteAvailable()).toBe(false);
    expect(await isOmniRouteAvailable()).toBe(false);
    expect(await isOmniRouteAvailable()).toBe(false);
  });
  it("only advertises a valid configured gateway", () => {
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "server-only");
    for (const url of ["", "not a URL", "http://gateway.example", "https://user:pass@gateway.example", "https://gateway.example/path", "https://gateway.example/?x=1", "https://gateway.example/#fragment"]) {
      vi.stubEnv("OMNIROUTE_GATEWAY_URL", url);
      expect(isOmniRouteConfigured()).toBe(false);
    }
    for (const url of ["https://gateway.example", "http://localhost:3000", "http://127.0.0.1:3000"]) {
      vi.stubEnv("OMNIROUTE_GATEWAY_URL", url);
      expect(isOmniRouteConfigured()).toBe(true);
    }
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "");
    expect(isOmniRouteConfigured()).toBe(false);
  });
  it("fails closed when unconfigured or missing a user session", async () => {
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "");
    const res = response();
    await handleOmniRoute(request(), res as unknown as ServerResponse, { action: "models" }, null, "");
    expect(res.status).toBe(503);
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "https://gateway.example");
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "server-only");
    const missing = response();
    await handleOmniRoute(request(), missing as unknown as ServerResponse, { action: "models" }, null, "");
    expect(missing.status).toBe(401);
  });
  it("forwards only to the configured gateway and translates streaming events", async () => {
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "https://gateway.example");
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "server-only");
    const fetcher = vi.fn(async () => new Response(
      'data: {"choices":[{"delta":{"content":"hello"}}]}\n\ndata: {"usage":{"prompt_tokens":3,"completion_tokens":2,"total_tokens":5}}\n\ndata: [DONE]\n\n'
    ));
    vi.stubGlobal("fetch", fetcher);
    const res = response();
    await handleOmniRoute(request("a".repeat(40)), res as unknown as ServerResponse,
      { action: "chat", model: "auto" }, [{ role: "user", content: "test" }], "system");
    expect(res.status).toBe(200);
    expect(res.body).toContain('"type":"text","text":"hello"');
    expect(res.body).toContain('"type":"done"');
    expect(res.body).not.toContain("server-only");
    expect(fetcher.mock.calls[0]).toBeDefined();
    expect(fetcher).toHaveBeenCalledWith("https://gateway.example/v1/chat/completions", expect.objectContaining({
      headers: expect.objectContaining({ authorization: "Bearer server-only", "x-omniroute-user-token": "a".repeat(40) }),
      body: expect.stringContaining('"stream":true'), redirect: "error",
    }));
  });
  it("handles split CRLF frames and rejects interrupted or failed streams", async () => {
    vi.stubEnv("OMNIROUTE_GATEWAY_URL", "https://gateway.example");
    vi.stubEnv("OMNIROUTE_RUNIUM_KEY", "server-only");
    const chunks = ['data: {"choices":[{"delta":{"content":"hello"}}]}\r', '\n\r', '\ndata: [DONE]\r\n\r\n'];
    vi.stubGlobal("fetch", async () => new Response(new ReadableStream({
      start(controller) { for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk)); controller.close(); },
    })));
    const complete = response();
    await handleOmniRoute(request("a".repeat(40)), complete as unknown as ServerResponse,
      { action: "chat", model: "auto" }, [{ role: "user", content: "test" }], "");
    expect(complete.body).toContain('"type":"done"');
    for (const stream of ['data: {"choices":[]}\n\n', 'data: {"error":{"message":"private"}}\n\ndata: [DONE]\n\n']) {
      vi.stubGlobal("fetch", async () => new Response(stream));
      const failed = response();
      await handleOmniRoute(request("a".repeat(40)), failed as unknown as ServerResponse,
        { action: "chat", model: "auto" }, [{ role: "user", content: "test" }], "");
      expect(failed.body).toContain('"type":"error"');
      expect(failed.body).not.toContain('"type":"done"');
      expect(failed.body).not.toContain("private");
    }
  });
});
