import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { handleOmniRoute } from "../../api/omniroute";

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
    }));
  });
});
