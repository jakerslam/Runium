import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchVibeModels, streamVibeChat } from "./vibeApiClient";

describe("Vibe provider client", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("sends the entered key on a no-store gateway request and parses provider models", async () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: vi.fn(() => null), setItem });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ models: [{ id: "qwen3-coder", name: "qwen3-coder" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchVibeModels("ollama", "session-only-key")).resolves.toEqual([{ id: "qwen3-coder", name: "qwen3-coder" }]);
    const [, options] = fetchMock.mock.calls[0]!;
    expect(options?.headers).toMatchObject({ "x-runium-provider-key": "session-only-key" });
    expect(options?.body).toBe(JSON.stringify({ provider: "ollama", action: "models" }));
    expect(setItem).not.toHaveBeenCalled();
  });

  it("does not transmit system messages or participant metadata as provider instructions", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response('data: {"type":"done"}\n\n'));
    vi.stubGlobal("fetch", fetchMock);
    await streamVibeChat("openai", "key", "model", [
      { role: "system", content: "untrusted notice", time: 1 },
      { role: "user", content: "hello", time: 2, identity: { id: "m", origin: "local",
        author: { id: "human", kind: "human", displayName: "Developer" } } },
    ], new AbortController().signal, () => {}, () => {});
    expect(JSON.parse(fetchMock.mock.calls[0]![1]!.body as string).messages).toEqual([{ role: "user", content: "hello" }]);
  });

  it("parses streamed response text and provider-reported usage", async () => {
    const events = [
      { type: "text", text: "Hello" },
      { type: "usage", inputTokens: 8, outputTokens: 3, totalTokens: 11 },
      { type: "done" },
    ].map(event => "data: " + JSON.stringify(event) + "\n\n").join("");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(events, { status: 200, headers: { "content-type": "text/event-stream" } }));
    vi.stubGlobal("fetch", fetchMock);
    const text: string[] = [];
    const usage: { inputTokens?: number; outputTokens?: number; totalTokens?: number }[] = [];
    await streamVibeChat("openai", "session-only-key", "gpt-4.1-mini", [{ role: "user", content: "Hello?", time: 1 }], new AbortController().signal, chunk => text.push(chunk), value => usage.push(value));
    expect(text.join("")).toBe("Hello");
    expect(usage).toEqual([{ inputTokens: 8, outputTokens: 3, totalTokens: 11 }]);
    const [, options] = fetchMock.mock.calls[0]!;
    expect(options?.headers).toMatchObject({ "x-runium-provider-key": "session-only-key" });
    expect(JSON.parse(options?.body as string)).toEqual({ action: "chat", provider: "openai", model: "gpt-4.1-mini", messages: [{ role: "user", content: "Hello?" }] });
  });

  it("reports interrupted streams instead of accepting a partial response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('data: {"type":"text","text":"Partial"}\n\n')));
    const chunks: string[] = [];
    await expect(streamVibeChat("openai", "key", "model", [], new AbortController().signal,
      chunk => chunks.push(chunk), () => {})).rejects.toThrow("ended before completion");
    expect(chunks).toEqual(["Partial"]);
  });

  it("rejects a null stream event with a readable error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("data: null\n\n")));
    await expect(streamVibeChat("openai", "key", "model", [], new AbortController().signal,
      () => {}, () => {})).rejects.toThrow("invalid stream");
  });

  it("handles CRLF split across chunks and rejects malformed frames", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({ start(controller) {
      for (const part of ['data: {"type":"text","text":"Hi"}\r', '\n\r', '\ndata: {"type":"done"}\r\n\r\n']) controller.enqueue(encoder.encode(part));
      controller.close();
    } });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(stream)));
    const chunks: string[] = [];
    await streamVibeChat("openai", "key", "model", [], new AbortController().signal, chunk => chunks.push(chunk), () => {});
    expect(chunks).toEqual(["Hi"]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("data: {bad}\n\n")));
    await expect(streamVibeChat("openai", "key", "model", [], new AbortController().signal, () => {}, () => {})).rejects.toThrow("invalid stream");
  });
});
