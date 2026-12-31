import http from "node:http";
import { createApprovalManager, terminalApproval, newInstanceId } from "./connection-approval.mjs";
import { startLocalAi } from "./local-ai.mjs";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, writeFile, readFile, unlink, stat } from "node:fs/promises";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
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
const equal = (a, b) => typeof a === "string" && typeof b === "string" && /^[a-f0-9]{64}$/.test(a) && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const origins = new Set(["https://runium.vercel.app", "https://jakerslam.github.io", "http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174", ...(process.env.RUNIUM_MCP_ORIGINS || "").split(",").filter(Boolean)]);
const action = process.argv[2];
async function inspectSession() {
  let info;
  try { info = JSON.parse(await readFile(file, "utf8")); }
  catch (error) { return { state: error.code === "ENOENT" ? "stopped" : "uncertain" }; }
  if (!Number.isInteger(info.port) || info.port < 1024 || info.port > 65535 || !/^[a-f0-9]{64}$/.test(info.admin ?? ""))
    return { state: "uncertain" };
  try {
    const response = await fetch("http://127.0.0.1:" + info.port + "/admin-status", {
      method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + info.admin },
      body: "{}", signal: AbortSignal.timeout(1500)
    });
    const result = await response.json();
    if (response.ok && result.service === "runium-companion" && (!info.instanceId || result.instanceId === info.instanceId))
      return { state: "running", info, version: result.version };
  } catch {}
  if (Number.isInteger(info.pid) && info.pid > 1) {
    try { process.kill(info.pid, 0); }
    catch (error) { if (error.code === "ESRCH") return { state: "stale", info }; }
  }
  return { state: "uncertain" };
}
async function prepareStart() {
  const state = await inspectSession();
  if (state.state === "stale") {
    // Recheck the record before removing a confirmed dead process's file.
    const current = JSON.parse(await readFile(file, "utf8"));
    if (current.admin !== state.info.admin) throw new Error("Companion state changed. Retry.");
    await unlink(file);
    return true;
  }
  if (state.state === "running") { console.error("Runium Companion already running on port " + state.info.port); return false; }
  if (state.state !== "stopped") throw new Error("Companion state is uncertain. Run runium-mcp doctor and inspect the session file before removing it.");
  return true;
}

if (action === "setup") {
  const { setup } = await import("./setup.mjs");
  await setup(process.argv.slice(3));
} else if (action === "status" || action === "stop") {
  const state = await inspectSession();
  if (action === "status") {
    console.log(JSON.stringify({ state: state.state, ...(state.state === "running" ? { port: state.info.port, version: state.version } : {}) }));
  } else if (state.state === "running") {
    const response = await fetch("http://127.0.0.1:" + state.info.port + "/admin-stop", {
      method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + state.info.admin }, body: "{}"
    });
    if (!response.ok) throw new Error("Companion refused shutdown.");
    console.log("Companion shutdown requested.");
  } else if (state.state === "stopped") console.log("Companion is stopped.");
  else throw new Error("Cannot verify companion ownership. Run doctor before removing stale state.");
} else if (action === "start" || action === "connect") {
  if (await prepareStart()) {
    if (process.argv.includes("--background")) {
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve"], { detached: true, stdio: "ignore", env: process.env });
      child.unref();
      let ready = false;
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 150));
        const state = await inspectSession();
        if (state.state === "running" && state.info.pid === child.pid) { ready = true; break; }
      }
      if (!ready) throw new Error("Background start failed. Check port availability with runium-mcp doctor or run start in the foreground.");
      console.log("Companion running in background. Use runium-mcp pair for manual pairing and runium-mcp stop to stop it.");
    } else {
      const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve"], { stdio: "inherit", env: process.env });
      const forward = signal => child.kill(signal);
      process.on("SIGINT", forward); process.on("SIGTERM", forward);
      child.on("exit", (code) => { process.exitCode = code ?? 0; });
      child.on("error", error => { console.error(error.message); process.exitCode = 1; });
    }
  }
} else if (action === "doctor" || action === "--version") {
  console.log(action === "--version" ? "0.8.0" : JSON.stringify({ version: "0.8.0", state: (await inspectSession()).state, node: process.version,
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
  const instanceId = newInstanceId();
  const approve = terminalApproval();
  const approvals = createApprovalManager({ approve });
  const discoveryRates = new Map();
  const pending = new Map();
  const attempts = new Map();
  const clients = new Map();
  const cancelClientRequests = id => {
    for (const [key, item] of pending) if (item.clientId === id) {
      clearTimeout(item.timer); pending.delete(key); item.reject(new Error("Agent revoked."));
    }
  };
  const removeClient = id => { clients.delete(id); cancelClientRequests(id); };
  const expireClients = () => {
    for (const client of clients.values()) if (Date.now() - client.seen > 45000) removeClient(client.id);
  };
  const save = () => writeFile(file, JSON.stringify({ admin, code, port, codeExpires: expires, pid: process.pid, instanceId }), { mode: 0o600 });
  // Exclusive creation prevents two companions from sharing the same credential file.
  const { open } = await import("node:fs/promises");
  const handle = await open(file, "wx", 0o600);
  await handle.writeFile(JSON.stringify({ admin, code, port, codeExpires: expires, pid: process.pid, instanceId })); await handle.close();
  const revoke = () => {
    session = null;
    clients.clear();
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
    // Discovery identifies a candidate only. It never grants a session or reveals workspace state.
    if (origin && req.method === "POST" && ["/discover", "/connection-request", "/connection-result", "/connection-cancel"].includes(req.url)) {
      const now = Date.now();
      let rate = discoveryRates.get(origin);
      if (!rate || rate.until <= now) { rate = { until: now + 60000, count: 0, requests: 0 }; discoveryRates.set(origin, rate); }
      if (++rate.count > 180) return send(429, { error: "Connection requests limited. Try again shortly." });
      if (req.url === "/connection-request" && ++rate.requests > 5) return send(429, { error: "Too many authorization requests." });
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
      if (req.url === "/discover" && origin) return send(200, {
        service: "runium-companion", protocolVersion: 2, version: "0.8.0",
        instanceId, capabilities: ["external-agents", "agent-collaboration", ...(approve ? ["terminal-approval"] : [])]
      });
      if (req.url === "/connection-request" && origin) {
        if (!approve) return send(409, { error: "Local terminal approval is unavailable. Use manual pairing." });
        if (available()) return send(409, { error: "A workspace is already paired. Disconnect it first." });
        if (!/^[a-f0-9]{64}$/.test(data.key ?? "") || typeof data.projectId !== "string" ||
            !data.projectId.length || data.projectId.length > 200 || typeof data.name !== "string" ||
            data.name.length > 200 || !modes.includes(data.mode) || data.instanceId !== instanceId)
          return send(400, { error: "Invalid connection request." });
        const details = { origin, projectId: data.projectId, name: data.name, mode: data.mode, instanceId };
        if (!approvals.request(details, data.key)) return send(409, { error: "Another approval is pending. Try again shortly." });
        return send(200, { state: "pending" });
      }
      if (req.url === "/connection-cancel" && origin) {
        if (!/^[a-f0-9]{64}$/.test(data.key ?? "") || data.instanceId !== instanceId)
          return send(403, { error: "Invalid connection request." });
        return send(200, { cancelled: approvals.cancel(data.key, origin) });
      }
      if (req.url === "/connection-result" && origin) {
        if (!/^[a-f0-9]{64}$/.test(data.key ?? "") || data.instanceId !== instanceId)
          return send(403, { error: "Connection request expired or companion restarted." });
        const result = approvals.take(data.key, origin);
        if (result.state === "missing") return send(410, { error: "Connection request expired." });
        if (result.state !== "approved") return send(200, { state: result.state });
        if (available()) return send(409, { error: "A workspace is already paired." });
        const { projectId, name, mode } = result.details;
        revoke();
        session = { token: secret(), origin, projectId, name, mode, seen: Date.now(), expires: Date.now() + 3600000 };
        code = ""; expires = 0; await save();
        return send(200, { state: "approved", token: session.token, expires: session.expires, protocol: 2 });
      }
      if (req.url === "/pair" && origin) {
        const count = attempts.get(origin) || { n: 0, until: Date.now() + 60000 };
        if (count.until < Date.now()) { count.n = 0; count.until = Date.now() + 60000; }
        count.n++; attempts.set(origin, count);
        if (count.n > 15 || Date.now() > expires || !equal(data.code, code) || !modes.includes(data.mode) || typeof data.projectId !== "string" || data.projectId.length > 200) return send(403, { error: "Invalid or expired pairing code" });
        revoke();
        session = { token: secret(), origin, projectId: data.projectId, name: String(data.name || "").slice(0, 200), mode: data.mode, seen: Date.now(), expires: Date.now() + 3600000 };
        code = ""; expires = 0; await save();
        return send(200, { token: session.token, expires: session.expires, protocol: 2 });
      }
      if (req.url === "/admin-status" && !origin && equal(token, admin))
        return send(200, { service: "runium-companion", version: "0.8.0", instanceId });
      if (req.url === "/admin-stop" && !origin && equal(token, admin)) {
        send(200, { stopping: true });
        setImmediate(() => void cleanup());
        return;
      }
      if (req.url === "/renew" && !origin && equal(token, admin)) {
        if (available()) return send(409, { error: "Workspace connected" });
        revoke(); code = secret(); expires = Date.now() + 600000; await save();
        return send(200, { ok: true });
      }
      if (req.url === "/register" && !origin && equal(token, admin)) {
        if (!available()) return send(409, { error: "No paired browser workspace" });
        expireClients();
        if (clients.size >= 16) return send(429, { error: "Too many agent connections" });
        const client = { id: randomUUID(), token: secret(), name: String(data.name || "External agent").slice(0, 100),
          collaborationToken: typeof data.collaborationToken === "string" && data.collaborationToken.length <= 256 ? data.collaborationToken : "",
          mode: null, createdAt: Date.now(), seen: Date.now(), lastActivity: 0, windowAt: Date.now(), count: 0 };
        clients.set(client.id, client);
        return send(200, { token: client.token });
      }
      if ((req.url === "/agent-heartbeat" || req.url === "/unregister") && !origin) {
        const client = [...clients.values()].find(c => equal(c.token, token));
        if (!client || !available()) return send(403, { error: "Agent revoked or expired." });
        if (req.url === "/unregister") removeClient(client.id);
        else client.seen = Date.now();
        return send(200, { ok: true });
      }
      if (req.url === "/agent" && !origin) {
        if (!available()) return send(409, { error: "No paired browser workspace" });
        const client = [...clients.values()].find(c => equal(c.token, token));
        if (!client) return send(403, { error: "Agent revoked or expired. Restart the client to request access again." });
        if (!client.mode) return send(403, { error: "Approve this agent in Runium AI Connections." });
        if (Date.now() - client.windowAt > 60000) { client.windowAt = Date.now(); client.count = 0; }
        if (++client.count > 120) return send(429, { error: "Agent rate limit exceeded" });
        const item = Object.hasOwn(registry, data.tool) ? registry[data.tool] : undefined;
        if (!item || !item.modes.includes(client.mode)) return send(403, { error: "Permission denied" });
        const parsed = item.schema.safeParse(data.input);
        if (!parsed.success || pending.size >= 8 || [...pending.values()].filter(p => p.clientId === client.id).length >= 2)
          return send(400, { error: "Invalid input or too many operations" });
        client.lastActivity = Date.now(); client.seen = Date.now();
        const id = randomUUID();
        try {
          const result = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => { pending.delete(id); reject(new Error("Browser operation timed out")); }, ["run_python", "build_project"].includes(data.tool) ? 130000 : 25000);
            pending.set(id, { clientId: client.id, tool: data.tool, input: parsed.data, resolve, reject, timer, delivered: false });
          });
          return send(200, { result });
        } catch (error) { return send(504, { error: error.message }); }
      }
      if (!origin || !session || session.origin !== origin || !equal(token, session.token) || Date.now() > session.expires) return send(403, { error: "Session denied" });
      if (req.url === "/disconnect") { revoke(); code = secret(); expires = Date.now() + 600000; await save(); return send(200, { disconnected: true }); }
      if (req.url === "/grant") {
        const client = clients.get(data.id);
        if (!client || !modes.includes(data.mode) || modes.indexOf(data.mode) > modes.indexOf(session.mode))
          return send(403, { error: "Invalid agent permission" });
        if (client.mode !== data.mode) cancelClientRequests(client.id);
        client.mode = data.mode;
        return send(200, { ok: true });
      }
      if (req.url === "/revoke") {
        if (!clients.has(data.id)) return send(404, { error: "Agent not found" });
        removeClient(data.id);
        return send(200, { ok: true });
      }
      if (req.url === "/heartbeat") { session.seen = Date.now(); return send(200, { ok: true }); }
      if (req.url === "/poll") {
        session.seen = Date.now();
        expireClients();
        const agents = [...clients.values()].map(({ id, name, mode, createdAt, lastActivity }) => ({ id, name, mode, createdAt, lastActivity }));
        // Only the paired browser receives these credentials. They never appear
        // in MCP tool inputs, results, or the agent list displayed in the UI.
        const collaborationCredentials = Object.fromEntries([...clients.values()]
          .filter(client => client.mode && client.collaborationToken)
          .map(client => [client.id, client.collaborationToken]));
        const next = [...pending].find(([, item]) => !item.delivered);
        if (!next) return send(200, { request: null, agents, collaborationCredentials });
        next[1].delivered = true;
        return send(200, { agents, collaborationCredentials, request: { id: next[0], clientId: next[1].clientId, tool: next[1].tool,
          input: next[1].input, projectId: session.projectId, mode: clients.get(next[1].clientId)?.mode } });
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
  let cleaning = false;
  const cleanup = async () => { if (cleaning) return; cleaning = true; approvals.clear(); revoke(); server.close(); await unlink(file).catch(() => {}); process.exit(0); };
  process.on("SIGINT", cleanup); process.on("SIGTERM", cleanup);
  server.on("error", async error => { await unlink(file).catch(() => {}); console.error(error.message); process.exit(1); });
} else if (action === "stdio") {
  // A valid HTTP error from the paired companion is an application or permission
  // failure, not evidence that the local transport needs to be restarted.
  class CompanionRequestError extends Error {}
  const server = new McpServer({ name: "runium-local", version: "0.8.0" });
  let agentToken = "";
  let registration;
  let heartbeat;
  const notify = endpoint => agentToken ? fetch(base + endpoint, { method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + agentToken },
    body: "{}", signal: AbortSignal.timeout(3000) }).catch(() => {}) : Promise.resolve();
  process.stdin.on("end", () => { clearInterval(heartbeat); void notify("/unregister"); });
  for (const [name, tool] of Object.entries(registry)) {
    const readOnly = !["run_workflow", "cancel_workflow", "propose_file_changes", "apply_file_changes", "build_project", "run_tests", "create_checkpoint", "restore_checkpoint", "run_preview", "stop_preview", "run_python", "cancel_execution", "create_file", "rename_file", "move_file", "delete_file"].includes(name);
    server.registerTool(name, { description: tool.description, inputSchema: tool.schema.shape,
      annotations: { readOnlyHint: readOnly, destructiveHint: false, openWorldHint: ["build_project", "run_tests", "run_python"].includes(name) }
    }, async input => {
      try {
        const info = JSON.parse(await readFile(file, "utf8"));
        if (info.port !== port) throw new Error("Companion port does not match.");
        if (!agentToken) {
          registration ??= (async () => {
            const response = await fetch(base + "/register", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + info.admin },
              body: JSON.stringify({ name: server.server.getClientVersion()?.name, collaborationToken: process.env.RUNIUM_AGENT_TOKEN || "" }) });
            const registered = await response.json();
            if (!response.ok) throw new CompanionRequestError(registered.error || "Agent registration failed");
            return registered.token;
          })().catch(error => { registration = undefined; throw error; });
          agentToken = await registration;
          if (!heartbeat) {
            heartbeat = setInterval(() => void notify("/agent-heartbeat"), 15000);
            heartbeat.unref();
          }
        }
        const response = await fetch(base + "/agent", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + agentToken }, body: JSON.stringify({ tool: name, input }), signal: AbortSignal.timeout(["run_python", "build_project"].includes(name) ? 135000 : 30000) });
        const data = await response.json();
        if (!response.ok) throw new CompanionRequestError(data.error || "Companion request failed");
        return { content: [{ type: "text", text: JSON.stringify(data.result) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Companion request failed";
        const hint = error instanceof CompanionRequestError ? "" : " Start the companion and pair Runium.";
        return { isError: true, content: [{ type: "text", text: message + hint }] };
      }
    });
  }
  await server.connect(new StdioServerTransport());
} else {
  console.error("Usage: runium-mcp doctor|setup|start|status|connect|stop|serve|pair|stdio|local-ai"); process.exitCode = 1;
}
