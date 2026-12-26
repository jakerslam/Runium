import type { VibeMessage } from "../components/Utilities/codeStudioVibePresentation";
import type { VibeTokenUsage } from "./vibeProviderContract";

export type LocalModel = { id: string; size?: number; digest?: string; family?: string; parameters?: string; quantization?: string; context?: number; capabilities: string[] };
export type LocalHardware = { platform: string; architecture: string; cores: number; totalMemory: number; freeMemory: number; gpu: string; memorySource?: string; homeDiskFree?: number };
export type LocalDiscovery = { version: string; models: LocalModel[]; hardware: LocalHardware; catalog?: { id: string; size: number }[] };
let session: string | undefined;
export const hasLocalAiSession = () => !!session;
let localSelection: { active: boolean; model: string; discovery: LocalDiscovery | null; context: number; limit: number } = {
  active: false, model: "", discovery: null, context: 4096, limit: 1024,
};
export const readLocalSelection = () => localSelection;
export const saveLocalSelection = (selection: typeof localSelection) => { localSelection = selection; };
const endpoint = "http://127.0.0.1:43128";
async function request(path: string, body: unknown, signal?: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(endpoint + path, { method: "POST", headers: {
      "content-type": "application/json", ...(session ? { authorization: "Bearer " + session } : {}),
    }, body: JSON.stringify(body), signal, redirect: "error", credentials: "omit" });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("Local AI bridge unavailable. Start runium-mcp local-ai and allow the browser's local-network connection.");
  }
  if (!response.ok) {
    let message = "Local AI request failed (" + response.status + ").";
    try { const data = await response.json() as { error?: string }; if (typeof data.error === "string") message = data.error; } catch { /* Keep status. */ }
    throw new Error(message);
  }
  return response;
}
export async function pairLocalAi(code: string) {
  const result = await (await request("/pair", { code: code.trim() })).json() as { token?: string };
  if (!result.token || !/^[a-f0-9]{64}$/.test(result.token)) throw new Error("Invalid Local AI session.");
  session = result.token;
}
export async function discoverLocalAi(): Promise<LocalDiscovery> {
  if (!session) throw new Error("Pair the Local AI bridge first.");
  const data = await (await request("/models", {})).json() as LocalDiscovery;
  if (!Array.isArray(data.models) || !data.hardware || typeof data.version !== "string") throw new Error("Invalid Local AI response.");
  return data;
}
export async function disconnectLocalAi() {
  try { if (session) await request("/disconnect", {}); } finally { session = undefined; }
}
export async function deleteLocalModel(model: string) { await request("/delete", { model, consent: true }); }
export async function unloadLocalModel(model: string) { await request("/unload", { model }); }
export const calibrationKeyFor = (version: string, digest: string, context: number) =>
  "runium:local-calibration:v2:" + version + ":" + digest + ":" + context;
export type LocalCalibration = { summary: string; firstMs: number; tokensPerSecond: number };
export function readCalibration(version: string, digest: string | undefined, context: number): LocalCalibration | undefined {
  if (!digest) return undefined;
  try {
    const raw = localStorage.getItem(calibrationKeyFor(version, digest, context));
    return raw ? JSON.parse(raw) as LocalCalibration : undefined;
  } catch { return undefined; }
}
export function recommendLocalModel(discovery: LocalDiscovery, context = 4096): LocalModel | undefined {
  // Weight size is only a conservative estimate. Leave room for cache and other applications.
  const budget = Math.min(discovery.hardware.totalMemory * 0.25, discovery.hardware.freeMemory * 0.65);
  return discovery.models.filter(m => {
    const measured = readCalibration(discovery.version, m.digest, context);
    return m.size && m.size * 1.7 <= budget && (!measured || (measured.firstMs < 8000 && measured.tokensPerSecond >= 8));
  }).sort((a,b) => (b.size ?? 0) - (a.size ?? 0))[0];
}

export async function streamLocalChat(model: string, messages: VibeMessage[], signal: AbortSignal,
  onText: (text: string) => void, onUsage: (usage: VibeTokenUsage) => void, context = 4096, limit = 1024, structured = false) {
  const response = await request("/chat", { model, messages: messages.filter(message => message.role === "user" || message.role === "assistant").map(({ role, content }) => ({ role, content })), context, limit, structured }, signal);
  if (!response.body) throw new Error("Local AI did not return a stream.");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = "", completed = false;
  const frame = (line: string) => {
    if (!line.trim()) return;
    const value = JSON.parse(line) as { message?: { content?: string }; done?: boolean; error?: string; prompt_eval_count?: number; eval_count?: number };
    if (value.error) throw new Error(value.error);
    if (typeof value.message?.content === "string") onText(value.message.content);
    if (value.done) {
      completed = true;
      const input = value.prompt_eval_count, output = value.eval_count;
      if (typeof input === "number" && typeof output === "number") onUsage({ inputTokens: input, outputTokens: output, totalTokens: input + output });
    }
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (buffer.length > 2_000_000) throw new Error("Local AI response exceeded the limit.");
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) { frame(buffer.slice(0, end)); buffer = buffer.slice(end + 1); }
      if (done) break;
    }
    if (buffer.trim()) frame(buffer);
    if (!completed) throw new Error("Local AI stream ended early.");
  } finally { await reader.cancel().catch(() => undefined); }
}

export async function downloadLocalModel(model: string, signal: AbortSignal, onProgress: (status: string) => void) {
  const response = await request("/pull", { model, consent: true }, signal);
  if (!response.body) throw new Error("Download stream unavailable.");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = "", complete = false;
  const frame = (line: string) => {
    if (!line.trim()) return;
    const value = JSON.parse(line) as { status?: string; total?: number; completed?: number; error?: string };
    if (value.error) throw new Error(value.error);
    if (value.status === "success") complete = true;
    const percent = value.total && typeof value.completed === "number" ? " · " + Math.round(value.completed / value.total * 100) + "%" : "";
    onProgress((value.status ?? "Downloading") + percent);
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (buffer.length > 1_000_000) throw new Error("Download stream exceeded the limit.");
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) { frame(buffer.slice(0, end)); buffer = buffer.slice(end + 1); }
      if (done) break;
    }
    if (buffer.trim()) frame(buffer);
    if (!complete) throw new Error("Download did not complete.");
  } finally { await reader.cancel().catch(() => undefined); }
}

export async function readLocalHardware(): Promise<LocalHardware> { return await (await request("/hardware", {})).json() as LocalHardware; }

// Local adapters expose only inference and discovery capabilities to the conversation.
export interface NativeInferenceProvider {
  discover(): Promise<LocalDiscovery>;
  streamChat: typeof streamLocalChat;
  disconnect(): Promise<void>;
}
export const ollamaLocalProvider: NativeInferenceProvider = {
  discover: discoverLocalAi,
  streamChat: streamLocalChat,
  disconnect: disconnectLocalAi,
};
