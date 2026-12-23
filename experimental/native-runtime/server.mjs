// Private experimental service. This file is deliberately excluded from the packaged companion.
import http from "node:http";
import path from "node:path";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { realpath, lstat, mkdir, unlink } from "node:fs/promises";
import { watch } from "node:fs";
import { decodeFiles, hash, materialize, listFiles, compare, writeAtomic, readBytes } from "./workspace.mjs";
import { detectTools, operationCommand, OwnedProcesses, freePort } from "./processes.mjs";
import { validatePackageInputs } from "./installPolicy.mjs";

const secret = () => randomBytes(32).toString("hex");
const equal = (a,b) => typeof a === "string" && typeof b === "string" && /^[a-f0-9]{64}$/.test(a) && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function localOrigin(value) {
  try { const u = new URL(value); return u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname) && !!u.port && u.origin === value; }
  catch { return false; }
}
const digestMap = map => hash(JSON.stringify([...map].map(([n,v]) => [n,v.revision]).sort(([a],[b]) => a.localeCompare(b))));
const serialize = map => [...map].map(([name, f]) => ({ name, content: f.dataUrl ? f.dataUrl + "," + f.bytes.toString("base64") :
  (f.bytes.includes(0) || !Buffer.from(f.bytes.toString("utf8")).equals(f.bytes) ? "data:application/octet-stream;base64," + f.bytes.toString("base64") : f.bytes.toString("utf8")) }));
export async function startNativeService({ parent, origin, port = 43129, onReady = () => {} }) {
  if (!localOrigin(origin)) throw new Error("Only an exact local development origin is supported.");
  const canonical = await realpath(parent), stat = await lstat(canonical);
  if (!stat.isDirectory() || (process.getuid && stat.uid !== process.getuid()) || (stat.mode & 0o077)) throw new Error("Choose a private, user-owned workspace parent.");
  if (process.platform === "win32") throw new Error("Native execution is currently POSIX experimental only.");
  let code = secret(), expires = Date.now() + 600000, session = null, busy = false, attempts = 0;
  const workspaces = new Map(), processes = new OwnedProcesses();
  function watchWorkspace(project) {
    try {
      project.watcher = watch(project.root, { recursive: true }, (_event, filename) => {
        const name = String(filename || "").replaceAll("\\", "/");
        if (name && !name.split("/").some(p => p.startsWith(".runium-") || ["node_modules", "dist", ".git", ".vite", "coverage"].includes(p))) project.changed = true;
      });
      project.watcher.on("error", () => { project.watchUnavailable = true; });
    } catch { project.watchUnavailable = true; }
  }
  const rotate = () => { code = secret(); expires = Date.now() + 600000; attempts = 0; onReady(code, server.address()?.port); };
  async function revoke() { session = null; await processes.stopAll(); processes.items.clear(); rotate(); }
  const server = http.createServer(async (req, res) => {
    const send = (status, value) => { if (res.destroyed) return; res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(value)); };
    const address = server.address();
    if (!address || req.headers.host !== "127.0.0.1:" + address.port || req.headers.origin !== origin) return send(403, { error: "Origin or host denied." });
    res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS"); res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json") return send(405, { error: "JSON POST required." });
    try {
      let body = "", size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 34 * 1024 * 1024) { send(413, { error: "Payload too large." }); req.destroy(); return; } body += chunk.toString(); }
      const d = JSON.parse(body || "{}");
      if (!d || typeof d !== "object" || Array.isArray(d)) return send(400, { error: "Invalid request." });
      if (req.url === "/pair") {
        if (++attempts > 15 || session || Date.now() > expires || !equal(d.code, code) || typeof d.projectId !== "string" || !/^[a-zA-Z0-9_-]{1,200}$/.test(d.projectId))
          return send(403, { error: "Invalid or expired pairing code." });
        session = { token: secret(), projectId: d.projectId, expires: Date.now() + 3600000, seen: Date.now() }; code = "";
        return send(200, { token: session.token, expires: session.expires, existing: workspaces.has(d.projectId) });
      }
      const token = (req.headers.authorization || "").replace(/^Bearer /, "");
      if (!session || !equal(token, session.token) || d.projectId !== session.projectId || Date.now() > session.expires)
        return send(403, { error: "Native authorization denied. Pair again." });
      session.seen = Date.now();
      const authorizedSession = session;
      const project = workspaces.get(session.projectId);
      if (req.url === "/disconnect") { await revoke(); return send(200, { ok: true }); }
      if (req.url === "/status") {
        if (project?.changed && !busy) {
          try { project.changed = digestMap(await listFiles(project.root)) !== digestMap(project.base); }
          catch { project.changed = true; }
        }
        for (const item of processes.items.values()) {
          if (item.state !== "running" || !item.port) continue;
          try {
            const response = await fetch("http://127.0.0.1:" + item.port + (item.kind === "server" ? "/health" : "/"), { signal: AbortSignal.timeout(500), redirect: "error" });
            item.ready = response.ok;
          } catch { item.ready = false; }
        }
        return send(200, { workspace: !!project, location: project?.root, nativeChanged: !!project?.changed, watchUnavailable: !!project?.watchUnavailable, operations: processes.snapshot() });
      }
      if (req.url === "/tools") return send(200, { tools: await detectTools(canonical) });
      if (req.url === "/materialize") {
        if (d.consent !== true || project || busy) return send(409, { error: "Workspace already exists or consent is missing." });
        busy = true;
        const projectId = session.projectId;
        try {
          const files = decodeFiles(d.files);
          const root = await materialize(canonical, files);
          if (session !== authorizedSession) return send(403, { error: "Authorization revoked. Workspace copy retained for review: " + root });
          const workspace = { root, base: files, changed: false, requests: new Map() };
          workspaces.set(projectId, workspace); watchWorkspace(workspace);
          return send(200, { workspace: true, revision: digestMap(files), location: root });
        } finally { busy = false; }
      }
      if (!project) return send(409, { error: "Authorize a native workspace first." });
      if (req.url === "/inspect") {
        const files = await listFiles(project.root);
        const pkg = files.get("package.json");
        const parsed = pkg ? JSON.parse(pkg.bytes.toString()) : {};
        const scripts = Object.fromEntries(Object.entries(parsed.scripts || {}).filter(([k,v]) => ["server","dev","test","build"].includes(k) && typeof v === "string"));
        const manager = files.has("pnpm-lock.yaml") && !files.has("package-lock.json") ? "pnpm" : files.has("package-lock.json") && !files.has("pnpm-lock.yaml") ? "npm" : null;
        return send(200, { scripts, manager, revision: digestMap(files), packageRevision: pkg?.revision, installed: !!project.installed });
      }
      if (req.url === "/sync-plan" || req.url === "/sync") {
        if (busy) return send(409, { error: "Workspace operation in progress." });
        busy = true;
        try {
          const browser = decodeFiles(d.files), disk = await listFiles(project.root);
          for (const [name, file] of disk) {
            const source = browser.get(name)?.revision === file.revision ? browser.get(name) : project.base.get(name);
            if (source?.revision === file.revision && source.dataUrl) file.dataUrl = source.dataUrl;
          }
          const plan = compare(project.base, browser, disk);
          const revision = hash(digestMap(browser) + digestMap(disk) + digestMap(project.base));
          if (req.url === "/sync-plan") return send(200, { ...plan, revision, incomingFiles: serialize(disk) });
          if (d.consent !== true || d.revision !== revision) return send(409, { error: "Workspace changed. Review a fresh synchronization plan." });
          const choices = d.choices || {};
          for (const name of plan.conflicts) if (!["browser","native"].includes(choices[name])) return send(409, { error: "Resolve every conflict first." });
          const result = new Map(disk);
          for (const name of [...plan.writes, ...plan.deletes, ...plan.conflicts.filter(n => choices[n] === "browser")]) {
            if (browser.has(name)) result.set(name, browser.get(name)); else result.delete(name);
          }
          const recovery = path.join(canonical, "recovery-" + randomUUID());
          if (session !== authorizedSession) return send(403, { error: "Authorization revoked." });
          await mkdir(recovery, { mode: 0o700 });
          try {
            for (const [name, f] of disk) await writeAtomic(recovery, name, f.bytes, null);
            for (const name of new Set([...disk.keys(), ...result.keys()])) {
              const before = disk.get(name)?.revision ?? null, after = result.get(name);
              if (before === (after?.revision ?? null)) continue;
              if (after) await writeAtomic(project.root, name, after.bytes, before);
              else {
                const current = await readBytes(project.root, name);
                if (hash(current) !== before) throw new Error("Workspace revision conflict: " + name);
                const { checkedPath } = await import("./workspace.mjs");
                await unlink(await checkedPath(project.root, name));
              }
            }
          } catch { return send(409, { error: "Synchronization interrupted. Recovery copy: " + recovery }); }
          project.base = result;
          project.changed = false;
          return send(200, { files: serialize(result), revision: digestMap(result), recovery });
        } finally { busy = false; }
      }
      if (req.url === "/start") {
        if (typeof d.requestId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(d.requestId)) return send(400, { error: "A request identifier is required." });
        const fingerprint = hash(JSON.stringify([d.kind, d.revision, d.packageRevision]));
        const previous = project.requests?.get(d.requestId);
        if (previous) return previous === fingerprint && d.consent === true ? send(200, { id: d.requestId }) : send(409, { error: "Request identifier already used." });
        if (d.consent !== true || busy || !["install","server","dev","test","build"].includes(d.kind)) return send(400, { error: "Explicit operation approval required." });
        if ((project.requests?.size ?? 0) >= 1000) return send(429, { error: "Operation request limit reached." });
        busy = true;
        try {
        const files = await listFiles(project.root), pkg = files.get("package.json");
        if (!pkg || pkg.revision !== d.packageRevision || digestMap(files) !== d.revision) return send(409, { error: "Project changed. Inspect and approve again." });
        const parsed = JSON.parse(pkg.bytes.toString()), manager = files.has("pnpm-lock.yaml") && !files.has("package-lock.json") ? "pnpm" : files.has("package-lock.json") && !files.has("pnpm-lock.yaml") ? "npm" : null;
        if (!manager) return send(400, { error: "A single supported lockfile is required." });
        await validatePackageInputs(project.root, files, manager);
        const dependencyRevision = hash(pkg.revision + files.get(manager === "pnpm" ? "pnpm-lock.yaml" : "package-lock.json").revision);
        if (d.kind !== "install" && project.installedRevision !== dependencyRevision)
          return send(409, { error: "Install the current dependency revision before running scripts." });
        const [command, args] = operationCommand(d.kind, manager, parsed.scripts);
        if (processes.snapshot().some(p => p.state === "running" && (p.kind === d.kind || p.kind === "install" || d.kind === "install"))) return send(409, { error: "Operation already running." });
        if (d.kind === "dev" && !processes.snapshot().some(p => p.kind === "server" && p.state === "running" && p.port)) {
          // A standalone Vite project is also supported.
        }
        const id = d.requestId, env = {}, previewPort = ["server","dev"].includes(d.kind) ? await freePort() : null;
        if (d.kind === "server") { env.PORT = String(previewPort); env.RUNIUM_API_PORT = String(previewPort); }
        if (d.kind === "dev") {
          env.PORT = String(previewPort);
          const api = [...processes.items.values()].find(p => p.kind === "server" && p.state === "running");
          if (api) env.RUNIUM_API_PORT = String(api.port);
          args.push("--host", "127.0.0.1", "--port", String(previewPort), "--strictPort");
        }
        if (session !== authorizedSession) return send(403, { error: "Authorization revoked." });
        const item = await processes.start(id, command, args, project.root, path.join(canonical, "runtime-home"), env);
        if (session !== authorizedSession) { await processes.stop(id); return send(403, { error: "Authorization revoked." }); }
        item.kind = d.kind; item.port = previewPort;
        project.requests.set(id, fingerprint);
        if (d.kind === "dev") item.preview = "http://127.0.0.1:" + previewPort;
        if (d.kind === "install") item.child.once("exit", code => { if (code === 0) { project.installed = true; project.installedRevision = dependencyRevision; } });
        return send(200, { id });
        } finally { busy = false; }
      }
      if (req.url === "/stop") { await processes.stop(d.id); return send(200, { ok: true }); }
      return send(404, { error: "Unknown native capability." });
    } catch (e) { return send(400, { error: String(e.message || "Native operation failed.").slice(0, 500) }); }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  onReady(code, server.address().port);
  const timer = setInterval(() => {
    if (session && (Date.now() > session.expires || Date.now() - session.seen > 20000)) void revoke();
  }, 2000); timer.unref();
  return { server, close: async () => { clearInterval(timer); for (const p of workspaces.values()) p.watcher?.close(); await processes.stopAll(); await new Promise(resolve => server.close(resolve)); } };
}
if (process.argv[1] && new URL(import.meta.url).pathname === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), parent = args[args.indexOf("--root") + 1], origin = args[args.indexOf("--origin") + 1];
  if (!args.includes("--experimental") || !args.includes("--root") || !args.includes("--origin")) {
    console.error("Usage: node experimental/native-runtime/server.mjs --experimental --root PRIVATE_DIRECTORY --origin http://127.0.0.1:5192"); process.exit(1);
  }
  const service = await startNativeService({ parent, origin, onReady: (code, port) => console.log("Native Runtime on 127.0.0.1:" + port + "\nPairing code: " + code) });
  for (const signal of ["SIGINT","SIGTERM"]) process.once(signal, () => { void service.close().finally(() => process.exit()); });
}
