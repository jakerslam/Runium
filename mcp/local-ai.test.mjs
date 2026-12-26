import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import { startLocalAi, localModelDetails, validModelName } from "./local-ai.mjs";

const tag = { name: "test:1b", size: 1000, digest: "abc" };
const show = { details: { format: "gguf", family: "test" }, model_info: { "general.architecture": "test" }, capabilities: ["completion", "thinking"] };
let runtime, bridge, code, token, calls = [];
const origin = "http://localhost:5173";
let base;
async function post(path, body = {}, opts = {}) {
  return fetch(base + path, { method: "POST", headers: { origin, "content-type": "application/json",
    ...(token ? { authorization: "Bearer " + token } : {}), ...opts }, body: JSON.stringify(body) });
}
beforeAll(async () => {
  runtime = http.createServer(async (req, res) => {
    let raw = ""; for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : {}; calls.push([req.method, req.url, body]);
    res.setHeader("content-type", "application/json");
    if (req.url === "/api/version") return res.end(JSON.stringify({ version: "0.40.25" }));
    if (req.url === "/api/tags") return res.end(JSON.stringify({ models: [tag, { name: "remote:latest" }, { name: "cloud:latest" }] }));
    if (req.url === "/api/show") return res.end(JSON.stringify(body.model === "remote:latest" ? { ...show, remote_host: "https://example.com" } : show));
    if (req.url === "/api/chat") return res.end('{"message":{"content":"Hello"}}\n{"done":true,"eval_count":1}\n');
    if (req.url === "/api/pull") return res.end('{"status":"success"}\n');
    return res.end("{}");
  });
  await new Promise(r => runtime.listen(0, "127.0.0.1", r));
  bridge = await startLocalAi({ port: 0, runtime: "http://127.0.0.1:" + runtime.address().port, origins: [origin], onReady: (c, p) => { code = c; base = "http://127.0.0.1:" + p; } });
});
afterAll(async () => { await bridge?.close(); await new Promise(r => runtime?.close(r)); });
describe("local inference boundary", () => {
  it("rejects cloud, remote and unsupported model metadata", () => {
    expect(validModelName("../x")).toBe(false);
    expect(validModelName("qwen:cloud")).toBe(false);
    expect(localModelDetails(tag, { ...show, remote_model: "remote" })).toBeNull();
    expect(localModelDetails(tag, { ...show, capabilities: [] })).toBeNull();
    expect(localModelDetails(tag, show).id).toBe(tag.name);
    expect(localModelDetails(tag, { ...show, details: { ...show.details, format: "safetensors" } })?.id).toBe(tag.name);
    expect(localModelDetails(tag, { ...show, details: { format: "unknown" } })).toBeNull();
    expect(localModelDetails(tag, { ...show, details: { format: "safetensors", remote_model: "remote" } })).toBeNull();
  });
  it("requires the allowed origin and independent pairing", async () => {
    expect((await post("/models", {}, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post("/models")).status).toBe(403);
    expect((await post("/pair", { code: "bad" })).status).toBe(403);
    const paired = await post("/pair", { code }); token = (await paired.json()).token;
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect((await post("/pair", { code })).status).toBe(403);
  });
  it("lists verified local models and streams bounded chat", async () => {
    const discovery = await (await post("/models")).json();
    expect(discovery.models.map(m => m.id)).toEqual(["test:1b"]);
    expect(discovery.hardware.totalMemory).toBeGreaterThan(0);
    const response = await post("/chat", { model: tag.name, messages: [{ role: "user", content: "Hi" }], context: 2048, limit: 256 });
    expect(await response.text()).toContain('"Hello"');
    expect(calls.find(c => c[1] === "/api/chat")[2].options).toEqual({ num_ctx: 2048, num_predict: 256 });
  });
  it("requests structured proposals for explicit edits and disables thinking for supported models", async () => {
    const response = await post("/chat", { model: tag.name, messages: [{ role: "user", content: "Add a comment" }], structured: true });
    expect(response.status).toBe(200);
    await response.text();
    const request = calls.filter(c => c[1] === "/api/chat").at(-1)[2];
    expect(request.think).toBe(false);
    expect(request.format.properties.changes.items.required).toEqual(["op", "path"]);
    expect(request.format.properties.changes.items.properties.op.enum).toContain("write");
  });
  it("rejects arbitrary endpoints, remote models and invalid messages", async () => {
    expect((await post("/proxy", { url: "http://example.com" })).status).toBe(404);
    expect((await post("/chat", { model: "remote:latest", messages: [] })).status).toBe(403);
    expect((await post("/chat", { model: tag.name, messages: [{ role: "system", content: "x" }] })).status).toBe(400);
  });
  it("requires explicit lifecycle consent", async () => {
    expect((await post("/pull", { model: "qwen2.5-coder:1.5b" })).status).toBe(400);
    expect((await post("/pull", { model: "untrusted/model", consent: true })).status).toBe(400);
    expect((await post("/delete", { model: tag.name })).status).toBe(400);
    expect((await post("/delete", { model: tag.name, consent: true })).status).toBe(200);
    expect(calls.some(c => c[0] === "DELETE" && c[1] === "/api/delete")).toBe(true);
  });
  it("revokes the session", async () => {
    expect((await post("/disconnect")).status).toBe(200);
    expect((await post("/models")).status).toBe(403);
  });
});
