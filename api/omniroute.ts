import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";

function json(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
function gatewayUrl() {
  const value = process.env.OMNIROUTE_GATEWAY_URL;
  if (!value || !process.env.OMNIROUTE_RUNIUM_KEY) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) return null;
    return url.origin;
  } catch { return null; }
}
/** Use the same validation for provider discovery and request handling. */
export function isOmniRouteConfigured() {
  return gatewayUrl() !== null;
}
/** Check the configured gateway with the server's application credential. */
export async function isOmniRouteAvailable() {
  const base = gatewayUrl();
  if (!base) return false;
  try {
    const response = await fetch(base + "/ready", {
      headers: { authorization: "Bearer " + process.env.OMNIROUTE_RUNIUM_KEY },
      signal: AbortSignal.timeout(2500), redirect: "error", cache: "no-store",
    });
    if (!response.ok) return false;
    const data = await response.json() as { inferenceEnabled?: unknown };
    return data.inferenceEnabled === true;
  } catch { return false; }
}
/** Called after the Vibe gateway's same-origin and request-size checks. */
export async function handleOmniRoute(req: IncomingMessage, res: ServerResponse, body: {
  action?: unknown; model?: unknown; period?: unknown; timezone?: unknown;
}, messages: { role: "user" | "assistant"; content: string }[] | null, system: string) {
  const base = gatewayUrl(), token = req.headers["x-runium-user-session"];
  if (!base) { json(res, 503, { error: "OmniRoute is not enabled on this deployment." }); return; }
  if (typeof token !== "string" || token.length < 32 || token.length > 8192) {
    json(res, 401, { error: "Sign in to Runium to connect OmniRoute." }); return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  res.on("close", () => { if (!res.writableEnded) controller.abort(); });
  const headers = { authorization: "Bearer " + process.env.OMNIROUTE_RUNIUM_KEY,
    "x-omniroute-user-token": token, "content-type": "application/json" };
  try {
    let path: string, payload: string | undefined;
    if (body.action === "models") path = "/v1/models";
    else if (body.action === "usage") {
      const period = typeof body.period === "string" ? body.period : "today";
      const timezone = typeof body.timezone === "string" ? body.timezone : "UTC";
      path = "/usage?" + new URLSearchParams({ period, timezone });
    } else if (body.action === "chat" && messages && typeof body.model === "string" &&
      ["auto", "low", "medium", "high"].includes(body.model)) {
      path = "/v1/chat/completions";
      payload = JSON.stringify({ model: body.model, request_id: randomUUID(), stream: true,
        messages: [{ role: "system", content: system }, ...messages] });
    } else { json(res, 400, { error: "Invalid OmniRoute action or routing policy." }); return; }
    const response = await fetch(base + path, { method: payload ? "POST" : "GET", headers,
      body: payload, signal: controller.signal, redirect: "error" });
    if (!response.ok) {
      json(res, response.status === 401 || response.status === 403 ? 401 : response.status === 429 ? 429 : 503,
        { error: response.status === 429 ? "OmniRoute quota or concurrency limit reached." : "OmniRoute connection or free routing is unavailable." });
      return;
    }
    if (body.action === "models") {
      const data = await response.json() as { data?: { id?: string; name?: string }[] };
      json(res, 200, { models: (data.data ?? []).filter(m => typeof m.id === "string" && ["auto","low","medium","high"].includes(m.id))
        .map(m => ({ id: m.id, name: m.name ?? m.id })) }); return;
    }
    if (body.action === "usage") { json(res, 200, await response.json()); return; }
    if (!response.body) throw new Error("Missing stream");
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    const emit = (data: unknown) => { if (!res.destroyed) res.write("data: " + JSON.stringify(data) + "\n\n"); };
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = "", done = false;
    try {
      for (;;) {
        const chunk = await reader.read();
        buffer = (buffer + decoder.decode(chunk.value, { stream: !chunk.done })).replace(/\r\n/g, "\n");
        if (buffer.length > 1048576) throw new Error("Oversized stream");
        let end;
        while ((end = buffer.indexOf("\n\n")) >= 0) {
          const frame = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          const data = frame.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
          if (!data) continue;
          if (data === "[DONE]") { done = true; continue; }
          const event = JSON.parse(data) as { error?: unknown; choices?: { delta?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } };
          if (event.error) throw new Error("Gateway stream failed");
          const text = event.choices?.[0]?.delta?.content;
          if (typeof text === "string" && text.length > 0) emit({ type: "text", text });
          if (event.usage) emit({ type: "usage", inputTokens: event.usage.prompt_tokens, outputTokens: event.usage.completion_tokens, totalTokens: event.usage.total_tokens });
        }
        if (chunk.done) break;
      }
      if (!done) throw new Error("Incomplete stream");
      emit({ type: "done" });
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    res.end();
  } catch {
    if (!res.headersSent && !res.destroyed) json(res, 503, { error: "OmniRoute is unavailable. No paid fallback was attempted." });
    else if (!res.destroyed) { res.write('data: {"type":"error","error":"OmniRoute stream interrupted."}\n\n'); res.end(); }
  } finally { clearTimeout(timer); }
}
