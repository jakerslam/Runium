import { getRuniumAccessToken } from "./runiumAccount";
import type { VibeProviderId, VibeProviderModel, VibeTokenUsage } from "./vibeProviderContract";
import type { VibeMessage } from "../components/Utilities/codeStudioVibePresentation";

type ProviderError = { error?: string };
type StreamEvent = { type?: unknown; text?: unknown; inputTokens?: unknown; outputTokens?: unknown; totalTokens?: unknown; error?: unknown };

export class VibeProviderError extends Error {
  constructor(message: string, public readonly status?: number) { super(message); }
}

export function connectionFailure(reason: unknown): "auth" | "unavailable" | null {
  if (reason instanceof VibeProviderError && (reason.status === 401 || reason.status === 403)) return "auth";
  if (reason instanceof TypeError) return "unavailable";
  const message = reason instanceof Error ? reason.message : "";
  if (/key|authentication|unauthorized|access denied|forbidden|session expired|\b(?:401|403)\b/i.test(message)) return "auth";
  if (/unavailable|interrupted|connection|bridge|timed out|fetch|pair.*first|stream ended/i.test(message)) return "unavailable";
  return null;
}

async function providerHeaders(provider: VibeProviderId, apiKey: string) {
  return { "Content-Type": "application/json", ...(provider === "omniroute"
    ? { "x-runium-user-session": await getRuniumAccessToken() }
    : { "x-runium-provider-key": apiKey }) };
}

async function providerRequest<T>(provider: VibeProviderId, apiKey: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/vibe", {
    method: "POST",
    signal,
    headers: await providerHeaders(provider, apiKey),
    body: JSON.stringify({ provider, ...body }),
  });
  if (!response.ok) {
    let detail = `Provider request failed (HTTP ${response.status}).`;
    try { const payload = await response.json() as ProviderError; if (typeof payload.error === "string") detail = payload.error; } catch { /* Keep the safe status message. */ }
    throw new VibeProviderError(detail, response.status);
  }
  return await response.json() as T;
}

export async function fetchVibeModels(provider: VibeProviderId, apiKey: string, signal?: AbortSignal) {
  const result = await providerRequest<{ models?: unknown }>(provider, apiKey, { action: "models" }, signal);
  if (!Array.isArray(result.models)) throw new Error("The provider returned an invalid model list.");
  return result.models.filter((model): model is VibeProviderModel => !!model && typeof model === "object" &&
    typeof (model as VibeProviderModel).id === "string" && typeof (model as VibeProviderModel).name === "string");
}

export async function testVibeModel(provider: VibeProviderId, apiKey: string, model: string, signal?: AbortSignal) {
  return providerRequest<{ tested: boolean; provider: VibeProviderId; model: string }>(provider, apiKey, { action: "test", model }, signal);
}

export async function streamVibeChat(
  provider: VibeProviderId,
  apiKey: string,
  model: string,
  messages: VibeMessage[],
  signal: AbortSignal,
  onText: (text: string) => void,
  onUsage: (usage: VibeTokenUsage) => void,
) {
  const response = await fetch("/api/vibe", {
    method: "POST",
    signal,
    headers: await providerHeaders(provider, apiKey),
    body: JSON.stringify({ action: "chat", provider, model, messages: messages.filter(message => message.role === "user" || message.role === "assistant").map(({ role, content }) => ({ role, content })) }),
  });
  if (!response.ok) {
    let detail = `Provider request failed (HTTP ${response.status}).`;
    try { const payload = await response.json() as ProviderError; if (typeof payload.error === "string") detail = payload.error; } catch { /* Keep the safe status message. */ }
    throw new VibeProviderError(detail, response.status);
  }
  if (!response.body) throw new Error("The provider did not return a streaming response.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;
  const readFrame = (frame: string) => {
    const data = frame.split("\n").filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
    if (!data) return;
    let event: StreamEvent;
    try {
      const parsed: unknown = JSON.parse(data);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid event");
      event = parsed as StreamEvent;
    } catch { throw new Error("The provider returned an invalid stream. Retry the request."); }
    if (event.type === "text" && typeof event.text === "string") onText(event.text);
    else if (event.type === "usage") onUsage({
      inputTokens: typeof event.inputTokens === "number" ? event.inputTokens : undefined,
      outputTokens: typeof event.outputTokens === "number" ? event.outputTokens : undefined,
      totalTokens: typeof event.totalTokens === "number" ? event.totalTokens : undefined,
    });
    else if (event.type === "done") completed = true;
    else if (event.type === "error") throw new Error(typeof event.error === "string" ? event.error : "The provider stream was interrupted.");
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer = (buffer + decoder.decode(value, { stream: !done })).replace(/\r\n/g, "\n");
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        readFrame(frame);
        boundary = buffer.indexOf("\n\n");
      }
      if (buffer.length > 1_000_000) throw new Error("The provider returned an oversized stream frame.");
      if (done) break;
    }
    if (buffer.trim()) readFrame(buffer);
    if (!completed) throw new Error("The provider stream ended before completion. Retry the request.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function fetchOmniRouteUsage(period = "today", timezone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return providerRequest<{ rows: { charged: number; usage_source: string; state: string; created: number; model: string }[]; limits: unknown; summary: { totals: { requests: number; tokens: number } };
    allowances: Record<string, { requests: number; tokens: number; requestsRemaining: number; tokensRemaining: number; nextExpiry: number | null }> }>(
    "omniroute", "", { action: "usage", period, timezone });
}
