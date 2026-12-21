import type { IncomingMessage, ServerResponse } from "node:http";

type ChatRole = "user" | "assistant";
type ChatMessage = { role: ChatRole; content: string };
type VibeRequest = IncomingMessage & { body?: unknown };

const MODELS = new Set(["gpt-4.1-mini", "gpt-4.1", "o4-mini"]);
const WINDOW_MS = 60_000;
const REQUEST_LIMIT = 12;
const buckets = new Map<string, { count: number; resetAt: number }>();

function sameOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (!origin || typeof origin !== "string") return true;
  const host = req.headers.host;
  if (!host || typeof host !== "string") return false;
  try { return new URL(origin).host === host; } catch { return false; }
}

function allowRequest(ip: string) {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || now >= bucket.resetAt) { buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS }); return true; }
  bucket.count += 1;
  return bucket.count <= REQUEST_LIMIT;
}

function json(res: ServerResponse, status: number, message: string) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify({ error: message }));
}

/** Keeps provider credentials server-side and only exposes a bounded, same-origin stream. */
export default async function handler(req: VibeRequest, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (!sameOrigin(req)) { json(res, 403, "Cross-origin Vibe Code requests are not permitted."); return; }
  if (req.method === "GET") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ configured: Boolean(process.env.OPENAI_API_KEY), models: [...MODELS] }));
    return;
  }
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); json(res, 405, "Use GET for provider status or POST for Vibe Code requests."); return; }
  const clientIp = (typeof req.headers["x-forwarded-for"] === "string" ? req.headers["x-forwarded-for"].split(",")[0]?.trim() : req.socket.remoteAddress) || "unknown";
  if (!allowRequest(clientIp)) { res.setHeader("Retry-After", "60"); json(res, 429, "Too many Vibe Code requests. Try again shortly."); return; }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) { json(res, 503, "The OpenAI provider is not configured for this workspace."); return; }

  const body = req.body && typeof req.body === "object" ? req.body as { model?: unknown; messages?: unknown } : {};
  if (typeof body.model !== "string" || !MODELS.has(body.model) || !Array.isArray(body.messages) || body.messages.length > 32) {
    json(res, 400, "The model or conversation payload is invalid."); return;
  }
  let totalChars = 0;
  const messages: ChatMessage[] = [];
  for (const item of body.messages) {
    if (!item || typeof item !== "object") { json(res, 400, "Conversation messages must be text."); return; }
    const message = item as { role?: unknown; content?: unknown };
    if ((message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" || message.content.length > 100_000) {
      json(res, 400, "A conversation message is invalid or too large."); return;
    }
    totalChars += message.content.length;
    messages.push({ role: message.role, content: message.content });
  }
  if (totalChars > 250_000) { json(res, 413, "Selected project context is too large for one request."); return; }

  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), 55_000);
  let disconnected = false;
  res.on("close", () => { if (!res.writableEnded) { disconnected = true; abort.abort(); } });
  try {
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", signal: abort.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: body.model, stream: true, stream_options: { include_usage: true }, messages: [
        { role: "system", content: "You are Runium's coding assistant. Use only the supplied project context. Reply with concise explanation. For requested edits, emit exactly one JSON object after the explanation: {\"changes\":[{\"op\":\"write\",\"path\":\"relative/path\",\"content\":\"complete file contents\"}]}. Supported operations: write (create or replace a whole file), delete (path only), rename (path and to), package-add and package-remove (packageName). Do not claim changes were applied. Use complete file contents for writes." },
        ...messages,
      ] }),
    });
    if (!upstream.ok) {
      const detail = await upstream.text();
      json(res, upstream.status === 429 ? 429 : 502, `OpenAI request failed (${upstream.status}): ${detail.slice(0, 300)}`);
      return;
    }
    if (!upstream.body) { json(res, 502, "OpenAI did not return a response stream."); return; }
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    const reader = upstream.body.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done || disconnected) break;
      if (value?.byteLength) res.write(Buffer.from(value));
    }
    if (!res.writableEnded) res.end();
  } catch (error) {
    if (!disconnected && !res.writableEnded) json(res, abort.signal.aborted ? 504 : 502, abort.signal.aborted ? "The provider request timed out or was cancelled." : error instanceof Error ? error.message : "OpenAI request failed.");
  } finally { clearTimeout(timeout); }
}
