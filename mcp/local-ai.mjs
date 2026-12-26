import http from "node:http";
import os from "node:os";
import { statfs, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomBytes, timingSafeEqual } from "node:crypto";

const approvedOrigins = ["https://runium.vercel.app", "https://jakerslam.github.io",
  "http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174"];
export const downloadCatalog = {
  "qwen2.5-coder:1.5b": 986000000,
  "qwen2.5-coder:3b": 1900000000,
  "qwen2.5-coder:7b": 4700000000
};
const secret = () => randomBytes(32).toString("hex");
const equal = (a, b) => typeof a === "string" && typeof b === "string" &&
  /^[a-f0-9]{64}$/.test(a) && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const validModelName = name => typeof name === "string" &&
  /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,120}(?::[a-zA-Z0-9._-]{1,40})?$/.test(name) &&
  !name.split("/").some(p => p === "." || p === ".." || !p) && !/cloud/i.test(name);
export function localModelDetails(tag, show) {
  if (!validModelName(tag?.name) || tag.remote_host || tag.remote_model || show?.remote_host || show?.remote_model || show?.details?.remote_host || show?.details?.remote_model ||
      !show?.model_info?.["general.architecture"] || !show?.details?.format ||
      !["gguf", "safetensors"].includes(show.details.format) || !Array.isArray(show.capabilities) || !show.capabilities.includes("completion")) return null;
  const d = show.details;
  return { id: tag.name, size: Number.isFinite(tag.size) ? tag.size : undefined,
    digest: typeof tag.digest === "string" ? tag.digest : undefined,
    family: typeof d.family === "string" ? d.family : undefined,
    parameters: typeof d.parameter_size === "string" ? d.parameter_size : undefined,
    quantization: typeof d.quantization_level === "string" ? d.quantization_level : undefined,
    context: Number(show.serving_context_length || show.model_info?.[show.model_info?.["general.architecture"] + ".context_length"]) || undefined,
    capabilities: show.capabilities.filter(c => ["completion", "tools", "vision", "thinking"].includes(c)) };
}
const execFileAsync = promisify(execFile);
export async function hardwareInfo() {
  let freeMemory = os.freemem(), memorySource = "OS free memory";
  try {
    if (os.platform() === "darwin") {
      const { stdout } = await execFileAsync("/usr/bin/vm_stat", [], { timeout: 1200, maxBuffer: 16384 });
      const pageSize = Number(stdout.match(/page size of (\d+) bytes/)?.[1]);
      const pages = label => Number(stdout.match(new RegExp("Pages " + label + ":\\s*(\\d+)"))?.[1] || 0);
      if (pageSize && pages("free")) {
        freeMemory = Math.min(os.totalmem(), pageSize * (pages("free") + pages("inactive") + pages("speculative")));
        memorySource = "Estimated free and reclaimable pages";
      }
    } else if (os.platform() === "linux") {
      const info = await readFile("/proc/meminfo", "utf8");
      const available = Number(info.match(/MemAvailable:\s*(\d+) kB/)?.[1]);
      if (available) { freeMemory = available * 1024; memorySource = "OS available memory estimate"; }
    }
  } catch { /* Fall back to Node's free-memory reading. */ }
  return { platform: os.platform(), architecture: os.arch(), cores: os.availableParallelism(),
    totalMemory: os.totalmem(), freeMemory, memorySource, gpu: "unknown" };
}
export async function startLocalAi({ port = 43128, runtime = "http://127.0.0.1:11434",
  origins = approvedOrigins, onReady = () => {} } = {}) {
  let code = secret(), expires = Date.now() + 600000, session = null, active = null;
  const attempts = new Map();
  const runtimeFetch = (path, body, signal) => fetch(runtime + path, {
    method: body ? "POST" : "GET", redirect: "error", signal: signal ?? AbortSignal.timeout(8000),
    ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {})
  });
  async function json(path, body) {
    const response = await runtimeFetch(path, body);
    if (!response.ok) throw new Error("Ollama request failed.");
    if (!response.body) throw new Error("Empty Ollama response.");
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let raw = "", size = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        size += value?.byteLength || 0;
        if (size > 8_000_000) throw new Error("Ollama response too large.");
        raw += decoder.decode(value, { stream: !done });
        if (done) break;
      }
      return JSON.parse(raw);
    } finally { await reader.cancel().catch(() => {}); }
  }
  async function models() {
    const version = await json("/api/version");
    if (typeof version.version !== "string" || !/^\d+\.\d+\.\d+/.test(version.version)) throw new Error("Ollama identity could not be verified.");
    const tags = await json("/api/tags");
    if (!Array.isArray(tags.models)) throw new Error("Invalid Ollama model list.");
    const found = [];
    for (const tag of tags.models.slice(0, 100)) {
      if (!validModelName(tag.name)) continue;
      try {
        const show = await json("/api/show", { model: tag.name });
        const model = localModelDetails(tag, show);
        if (model) found.push(model);
      } catch { /* Exclude models whose locality cannot be verified. */ }
    }
    let homeDiskFree;
    try { const disk = await statfs(os.homedir()); homeDiskFree = Number(disk.bavail) * Number(disk.bsize); } catch {}
    return { version: version.version, models: found, hardware: { ...await hardwareInfo(), homeDiskFree },
      catalog: Object.entries(downloadCatalog).map(([id, size]) => ({ id, size })) };
  }
  const server = http.createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(data)); };
    const address = server.address();
    if (!address || typeof address === "string" || req.headers.host !== "127.0.0.1:" + address.port) return send(403, { error: "Host denied." });
    const origin = req.headers.origin;
    if (!origin || !origins.includes(origin)) return send(403, { error: "Origin denied." });
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    res.setHeader("Access-Control-Allow-Private-Network", "true");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json") return send(405, { error: "JSON POST required." });
    try {
      let raw = "", size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 256000) { send(413, { error: "Request too large." }); return; }
        raw += chunk.toString();
      }
      const data = JSON.parse(raw || "{}");
      if (!data || typeof data !== "object" || Array.isArray(data)) return send(400, { error: "Invalid request." });
      if (req.url === "/pair") {
        const attempt = attempts.get(origin) || { count: 0, until: Date.now() + 60000 };
        if (attempt.until < Date.now()) { attempt.count = 0; attempt.until = Date.now() + 60000; }
        attempt.count++; attempts.set(origin, attempt);
        if (attempt.count > 15 || Date.now() > expires || !equal(data.code, code)) return send(403, { error: "Invalid or expired Local AI pairing code." });
        active?.abort(); session = { token: secret(), origin, expires: Date.now() + 3600000 };
        code = ""; expires = 0;
        return send(200, { token: session.token, expires: session.expires });
      }
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      if (!session || session.origin !== origin || session.expires < Date.now() || !equal(token, session.token)) return send(403, { error: "Local AI session denied. Restart the bridge to pair again." });
      if (req.url === "/disconnect") {
        active?.abort(); session = null; code = secret(); expires = Date.now() + 600000;
        console.error("New Local AI pairing code: " + code);
        return send(200, { disconnected: true });
      }
      if (req.url === "/hardware") return send(200, await hardwareInfo());
      if (req.url === "/models") {
        try { return send(200, await models()); }
        catch { return send(503, { error: "Ollama is unreachable or did not identify itself. Start Ollama and retry." }); }
      }
      if (req.url === "/pull") {
        if (data.consent !== true || !Object.hasOwn(downloadCatalog, data.model)) return send(400, { error: "Explicit consent and a catalog model are required." });
        const available = await models();
        if (available.hardware.homeDiskFree !== undefined && available.hardware.homeDiskFree < downloadCatalog[data.model] * 1.2) return send(409, { error: "Insufficient space on the home volume for this download." });
        if (available.models.some(m => m.id === data.model)) return send(409, { error: "Model already installed. No update was requested." });
        if (active) return send(409, { error: "Another local operation is running." });
        const abort = new AbortController(); active = abort;
        const timeout = setTimeout(() => abort.abort(), 3600000);
        res.on("close", () => { if (!res.writableEnded) abort.abort(); });
        try {
          const response = await runtimeFetch("/api/pull", { model: data.model, stream: true, insecure: false }, abort.signal);
          if (!response.ok || !response.body) throw new Error("Download failed.");
          res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
          for await (const chunk of response.body) {
            if (!res.write(chunk)) await new Promise(resolve => { res.once("drain", resolve); res.once("close", resolve); });
          }
          res.end();
        } catch {
          if (!res.headersSent) send(503, { error: "Model download failed." });
          else if (!res.destroyed) res.end(JSON.stringify({ error: "Model download interrupted." }) + "\n");
        } finally { clearTimeout(timeout); if (active === abort) active = null; }
        return;
      }
      if (req.url !== "/chat" && req.url !== "/unload" && req.url !== "/delete") return send(404, { error: "Unknown capability." });
      if (!validModelName(data.model)) return send(400, { error: "Invalid local model." });
      const available = await models();
      const selectedModel = available.models.find(m => m.id === data.model);
      if (!selectedModel) return send(403, { error: "Model locality could not be verified." });
      if (active) return send(409, { error: "Another local inference is running." });
      if (req.url === "/delete") {
        if (data.consent !== true) return send(400, { error: "Explicit deletion consent required." });
        const response = await fetch(runtime + "/api/delete", { method: "DELETE", redirect: "error",
          signal: AbortSignal.timeout(15000), headers: { "content-type": "application/json" }, body: JSON.stringify({ model: data.model }) });
        if (!response.ok) return send(503, { error: "Model removal failed." });
        return send(200, { deleted: true });
      }
      if (req.url === "/unload") {
        await json("/api/generate", { model: data.model, keep_alive: 0, stream: false });
        return send(200, { unloaded: true });
      }
      if (!Array.isArray(data.messages) || !data.messages.length || data.messages.length > 64 ||
          data.messages.some(m => !m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 200000)) return send(400, { error: "Invalid chat messages." });
      const context = Number.isInteger(data.context) && data.context >= 1024 && data.context <= 16384 ? data.context : 4096;
      const limit = Number.isInteger(data.limit) && data.limit >= 32 && data.limit <= 4096 ? data.limit : 1024;
      const abort = new AbortController(); active = abort;
      const timeout = setTimeout(() => abort.abort(), 180000);
      res.on("close", () => { if (!res.writableEnded) abort.abort(); });
      try {
        const response = await runtimeFetch("/api/chat", { model: data.model, messages: data.messages.map(({role,content}) => ({role,content})),
          stream: true, keep_alive: "2m", ...(selectedModel.capabilities.includes("thinking") ? { think: false } : {}),
          ...(data.structured === true ? { format: { type: "object", properties: { changes: { type: "array", minItems: 1, maxItems: 20, items: {
            type: "object", properties: { op: { type: "string", enum: ["replace", "write", "delete", "rename"] }, path: { type: "string" },
              content: { type: "string" }, to: { type: "string" }, oldText: { type: "string" }, newText: { type: "string" } }, required: ["op", "path"] } } }, required: ["changes"] } } : {}),
          options: { num_ctx: context, num_predict: limit } }, abort.signal);
        if (!response.ok || !response.body) throw new Error("Ollama could not start inference.");
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        for await (const chunk of response.body) {
          if (!res.write(chunk)) await new Promise(resolve => { res.once("drain", resolve); res.once("close", resolve); });
        }
        res.end();
      } catch {
        if (!res.headersSent) send(503, { error: "Local inference failed. Check Ollama and available memory." });
        else { if (!res.destroyed) res.end(JSON.stringify({ error: "Local inference interrupted." }) + "\n"); }
      } finally { clearTimeout(timeout); if (active === abort) active = null; }
    } catch {
      if (!res.headersSent) send(400, { error: "Local AI request failed." });
    }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
  onReady(code, server.address().port);
  return { server, close: () => { active?.abort(); return new Promise(resolve => server.close(resolve)); } };
}
