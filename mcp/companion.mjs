import http from "node:http";
import { startLocalAi } from "./local-ai.mjs";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile, readFile, unlink, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registry, modes } from "./registry.mjs";

const port = Number(process.env.RUNIUM_MCP_PORT || 43127);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid port");
const base = "http://127.0.0.1:" + port;
const directory = path.join(os.homedir(), ".runium-mcp");
const file = path.join(directory, "session.json");
const secret = () => randomBytes(32).toString("hex");
const equal = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const origins = new Set(["https://runium.vercel.app", "https://jakerslam.github.io", "http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174", ...(process.env.RUNIUM_MCP_ORIGINS || "").split(",").filter(Boolean)]);
const action = process.argv[2];
if (action === "setup") {
  const { setup } = await import("./setup.mjs");
  await setup(process.argv.slice(3));
} else if (action === "doctor" || action === "--version") {
  console.log(action === "--version" ? "0.3.0" : JSON.stringify({ version: "0.3.0", node: process.version,
    supportedNode: Number(process.versions.node.split(".")[0]) >= 24, port, tools: Object.keys(registry).length }));
} else if (action === "pair") {
  const info = JSON.parse(await readFile(file, "utf8"));
  if (!info.code || (info.codeExpires && Date.now() >= info.codeExpires)) {
    const response = await fetch("http://127.0.0.1:" + info.port + "/renew", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + info.admin }, body: "{}" });
    if (!response.ok) throw new Error("A workspace is still connected. Disconnect it before pairing again.");
    info.code = JSON.parse(await readFile(file, "utf8")).code;
  }
  console.log("Port: " + info.port + "\nPairing code: " + info.code);
} else if (action === "local-ai") {
  const localPort = 43128;
  if (!Number.isInteger(localPort) || localPort < 1024 || localPort > 65535) throw new Error("Invalid Local AI port");
  await startLocalAi({ port: localPort, origins: [...origins], onReady: (pairCode, port) => {
    console.log("Runium Local AI on 127.0.0.1:" + port + "\nPairing code: " + pairCode);
  } });
} else if (action === "serve") {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const admin = secret();
  let code = secret(), expires = Date.now() + 10 * 60_000, session = null;
  const pending = new Map();
  const attempts = new Map();
  let agentWindow = { at: Date.now(), count: 0 };
  const save = () => writeFile(file, JSON.stringify({ admin, code, port, codeExpires: expires }), { mode: 0o600 });
  // Exclusive creation prevents two companions from sharing the same credential file.
  const { open } = await import("node:fs/promises");
  const handle = await open(file, "wx", 0o600);
  await handle.writeFile(JSON.stringify({ admin, code, port, codeExpires: expires })); await handle.close();
  const revoke = () => {
    session = null;
    for (const item of pending.values()) { clearTimeout(item.timer); item.reject(new Error("Workspace disconnected.")); }
    pending.clear();
  };
  const available = () => session && session.expires > Date.now() && Date.now() - session.seen < 15000;
  const server = http.createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); };
    if (req.headers.host !== "127.0.0.1:" + port) return send(403, { error: "Host denied" });
    const origin = req.headers.origin;
    if (origin) {
      if (!origins.has(origin)) return send(403, { error: "Origin denied" });
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
      if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    }
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json") return send(405, { error: "JSON POST required" });
    try {
      let body = "", size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2_200_000) { send(413, { error: "Request too large" }); req.destroy(); return; }
        body += chunk.toString();
      }
      const data = JSON.parse(body || "{}");
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      if (req.url === "/pair" && origin) {
        const count = attempts.get(origin) || { n: 0, until: Date.now() + 60000 };
        if (count.until < Date.now()) { count.n = 0; count.until = Date.now() + 60000; }
        count.n++; attempts.set(origin, count);
        if (count.n > 15 || Date.now() > expires || !equal(data.code, code) || !modes.includes(data.mode) || typeof data.projectId !== "string" || data.projectId.length > 200) return send(403, { error: "Invalid or expired pairing code" });
        revoke();
        session = { token: secret(), origin, projectId: data.projectId, name: String(data.name || "").slice(0, 200), mode: data.mode, seen: Date.now(), expires: Date.now() + 3600000 };
        code = ""; expires = 0; await save();
        return send(200, { token: session.token, expires: session.expires });
      }
      if (req.url === "/renew" && !origin && equal(token, admin)) {
        if (available()) return send(409, { error: "Workspace connected" });
        revoke(); code = secret(); expires = Date.now() + 600000; await save();
        return send(200, { ok: true });
      }
      if (req.url === "/agent" && !origin && equal(token, admin)) {
        if (!available()) return send(409, { error: "No paired browser workspace" });
        if (Date.now() - agentWindow.at > 60000) agentWindow = { at: Date.now(), count: 0 };
        if (++agentWindow.count > 120) return send(429, { error: "Rate limit exceeded" });
        if (typeof data.client === "string") session.client = data.client.slice(0, 100);
        const item = Object.hasOwn(registry, data.tool) ? registry[data.tool] : undefined;
        if (!item || !item.modes.includes(session.mode)) return send(403, { error: "Permission denied" });
        const parsed = item.schema.safeParse(data.input);
        if (!parsed.success || pending.size >= 8) return send(400, { error: "Invalid input or too many operations" });
        const id = randomUUID();
        try {
          const result = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => { pending.delete(id); reject(new Error("Browser operation timed out")); }, ["run_python", "build_project"].includes(data.tool) ? 130000 : 25000);
            pending.set(id, { tool: data.tool, input: parsed.data, resolve, reject, timer, delivered: false });
          });
          return send(200, { result });
        } catch (error) { return send(504, { error: error.message }); }
      }
      if (!origin || !session || session.origin !== origin || !equal(token, session.token) || Date.now() > session.expires) return send(403, { error: "Session denied" });
      if (req.url === "/disconnect") { revoke(); code = secret(); expires = Date.now() + 600000; await save(); return send(200, { disconnected: true }); }
      if (req.url === "/heartbeat") { session.seen = Date.now(); return send(200, { ok: true }); }
      if (req.url === "/poll") {
        session.seen = Date.now();
        const next = [...pending].find(([, item]) => !item.delivered);
        if (!next) return send(200, { request: null, client: session.client, connectedAt: session.expires - 3600000 });
        next[1].delivered = true;
        return send(200, { request: { id: next[0], tool: next[1].tool, input: next[1].input, projectId: session.projectId, mode: session.mode } });
      }
      if (req.url === "/result") {
        const item = pending.get(data.id);
        if (!item || !item.delivered) return send(404, { error: "Request expired" });
        clearTimeout(item.timer); pending.delete(data.id);
        if (data.error) item.reject(new Error(String(data.error).slice(0, 1000))); else item.resolve(data.result);
        return send(200, { ok: true });
      }
      return send(404, { error: "Unknown endpoint" });
    } catch { if (!res.headersSent) send(400, { error: "Invalid request" }); }
  });
  server.requestTimeout = 30000;
  server.listen(port, "127.0.0.1", () => console.error("Runium companion listening on " + base + ". Run the pair command for a code."));
  const cleanup = async () => { revoke(); server.close(); await unlink(file).catch(() => {}); process.exit(0); };
  process.on("SIGINT", cleanup); process.on("SIGTERM", cleanup);
  server.on("error", async error => { await unlink(file).catch(() => {}); console.error(error.message); process.exit(1); });
} else if (action === "stdio") {
  const server = new McpServer({ name: "runium-local", version: "0.3.0" });
  for (const [name, tool] of Object.entries(registry)) {
    const readOnly = !["run_workflow", "cancel_workflow", "propose_file_changes", "apply_file_changes", "build_project", "run_tests", "create_checkpoint", "restore_checkpoint", "run_preview", "stop_preview", "run_python", "cancel_execution", "create_file", "rename_file", "move_file", "delete_file"].includes(name);
    server.registerTool(name, { description: tool.description, inputSchema: tool.schema.shape,
      annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: ["build_project", "run_tests", "run_python"].includes(name) }
    }, async input => {
      try {
        const info = JSON.parse(await readFile(file, "utf8"));
        if (info.port !== port) throw new Error("Companion port does not match.");
        const response = await fetch(base + "/agent", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + info.admin }, body: JSON.stringify({ tool: name, input, client: server.server.getClientVersion()?.name }), signal: AbortSignal.timeout(["run_python", "build_project"].includes(name) ? 135000 : 30000) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Companion request failed");
        return { content: [{ type: "text", text: JSON.stringify(data.result) }] };
      } catch (error) { return { isError: true, content: [{ type: "text", text: error.message + " Start the companion and pair Runium." }] }; }
    });
  }
  await server.connect(new StdioServerTransport());
} else {
  console.error("Usage: runium-mcp doctor|serve|pair|stdio|local-ai"); process.exitCode = 1;
}
