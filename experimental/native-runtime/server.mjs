// Private experimental service. This file is deliberately excluded from the packaged companion.
import http from "node:http";
import path from "node:path";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { realpath, lstat, mkdir, unlink } from "node:fs/promises";
import { watch } from "node:fs";
import { decodeFiles, hash, materialize, listFiles, compare, writeAtomic, readBytes, checkoutManifest, snapshotCheckout } from "./workspace.mjs";
import { detectTools, operationCommand, OwnedProcesses, freePort } from "./processes.mjs";
import { validatePackageInputs } from "./installPolicy.mjs";
import { loadRegistry, saveRegistry, pendingJournals, writeRecord, encodeBase, decodeBase } from "./registry.mjs";

const secret = () => randomBytes(32).toString("hex");
const equal = (a,b) => typeof a === "string" && typeof b === "string" && /^[a-f0-9]{64}$/.test(a) && /^[a-f0-9]{64}$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function localOrigin(value) {
  try { const u = new URL(value); return u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname) && !!u.port && u.origin === value; }
  catch { return false; }
}
const digestMap = map => hash(JSON.stringify([...map].map(([n,v]) => [n,v.revision]).sort(([a],[b]) => a.localeCompare(b))));
const serialize = map => [...map].map(([name, f]) => ({ name, content: f.dataUrl ? f.dataUrl + "," + f.bytes.toString("base64") :
  (f.bytes.includes(0) || !Buffer.from(f.bytes.toString("utf8")).equals(f.bytes) ? "data:application/octet-stream;base64," + f.bytes.toString("base64") : f.bytes.toString("utf8")) }));
export async function startNativeService({ parent, origin, port = 43129, checkouts = [], onReady = () => {}, interruptAfterWrites = Infinity }) {
  if (!localOrigin(origin)) throw new Error("Only an exact local development origin is supported.");
  const canonical = await realpath(parent), stat = await lstat(canonical);
  if (!stat.isDirectory() || (process.getuid && stat.uid !== process.getuid()) || (stat.mode & 0o077)) throw new Error("Choose a private, user-owned workspace parent.");
  if (process.platform === "win32") throw new Error("Native execution is currently POSIX experimental only.");
  const authorizedCheckouts = new Map();
  for (const input of checkouts) {
    const root = await realpath(input);
    if (root !== path.resolve(input) || root === canonical || canonical.startsWith(root + path.sep) || root.startsWith(canonical + path.sep) ||
        !(await lstat(root)).isDirectory()) throw new Error("Checkout must be a canonical directory outside the runtime root.");
    const id = hash(root).slice(0, 32);
    authorizedCheckouts.set(id, { id, label: path.basename(root), root });
  }
  let code = secret(), expires = Date.now() + 600000, session = null, busy = false, attempts = 0, closing = false, closePromise;
  const workspaces = await loadRegistry(canonical), processes = new OwnedProcesses();
  // Keep bounded, sanitized diagnostics for the authorized project across reconnects.
  const diagnostics = new Map();
  function watchWorkspace(project) {
    try {
      project.watcher = watch(project.root, { recursive: true }, (_event, filename) => {
        const name = String(filename || "").replaceAll("\\", "/");
        if (name && !name.split("/").some(p => p.startsWith(".runium-") || ["node_modules", "dist", ".git", ".vite", "coverage"].includes(p))) project.changed = true;
      });
      project.watcher.on("error", () => { project.watchUnavailable = true; });
    } catch { project.watchUnavailable = true; }
  }
  for (const workspace of workspaces.values()) watchWorkspace(workspace);
  const rotate = () => { if (closing) return; code = secret(); expires = Date.now() + 600000; attempts = 0; onReady(code, server.address()?.port); };
  async function revoke() {
    const projectId = session?.projectId;
    session = null;
    await processes.stopAll();
    if (projectId) {
      const previous = diagnostics.get(projectId) ?? [];
      const byId = new Map([...previous, ...processes.snapshot()].map(item => [item.id, item]));
      diagnostics.delete(projectId); diagnostics.set(projectId, [...byId.values()].slice(-32));
      if (diagnostics.size > 8) diagnostics.delete(diagnostics.keys().next().value);
    }
    processes.items.clear(); rotate();
  }
  const server = http.createServer(async (req, res) => {
    const send = (status, value) => { if (res.destroyed) return; res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(value)); };
    if (closing) return send(503, { error: "Native service is shutting down." });
    const address = server.address();
    if (!address || req.headers.host !== "127.0.0.1:" + address.port || req.headers.origin !== origin) return send(403, { error: "Origin or host denied." });
    res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS"); res.setHeader("Access-Control-Allow-Headers", "content-type, authorization");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json") return send(405, { error: "JSON POST required." });
    try {
      let body = "", size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 34 * 1024 * 1024) { send(413, { error: "Payload too large." }); req.destroy(); return; } body += chunk.toString(); }
      if (closing) return send(503, { error: "Native service is shutting down." });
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
          try { project.changed = digestMap(await listFiles(project.root, project.checkout)) !== digestMap(project.base); }
          catch { project.changed = true; }
        }
        for (const item of processes.items.values()) {
          if (item.state !== "running" || !item.port) continue;
          try {
            const response = await fetch("http://127.0.0.1:" + item.port + (item.kind === "server" ? "/health" : "/"), { signal: AbortSignal.timeout(500), redirect: "error" });
            item.ready = response.ok;
          } catch { item.ready = false; }
        }
        const recoveries = project ? (await pendingJournals(canonical, session.projectId, project.root)).map(j => j.id) : [];
        return send(200, { workspace: !!project, checkout: !!project?.checkout, mode: project ? (project.checkout ? "checkout" : "copy") : undefined, location: project?.root, recoveries, nativeChanged: !!project?.changed, watchUnavailable: !!project?.watchUnavailable, operations: [...new Map([...(diagnostics.get(session.projectId) ?? []), ...processes.snapshot()].map(item => [item.id, item])).values()] });
      }
      if (req.url === "/tools") return send(200, { tools: await detectTools(canonical) });
      if (req.url === "/checkouts") return send(200, { checkouts: [...authorizedCheckouts.values()].map(({ id, label }) => ({ id, label })) });
      if (req.url === "/checkout-manifest") {
        const checkout = authorizedCheckouts.get(d.checkoutId);
        if (!checkout) return send(403, { error: "Checkout is not authorized." });
        return send(200, await checkoutManifest(checkout.root));
      }
      if (req.url === "/checkout") {
        const checkout = authorizedCheckouts.get(d.checkoutId);
        if (!checkout || d.consent !== true) return send(403, { error: "Checkout approval required." });
        if (project || busy) return send(409, { error: "Workspace already exists or operation is busy." });
        busy = true;
        const projectId = session.projectId;
        try {
          const workspace = await snapshotCheckout(canonical, checkout.root);
          if (session !== authorizedSession) return send(403, { error: "Authorization revoked; snapshot retained for review: " + workspace.root });
          Object.assign(workspace, { changed: false, requests: new Map() });
          workspaces.set(projectId, workspace);
          try { await saveRegistry(canonical, workspaces); } catch (error) { workspaces.delete(projectId); throw error; }
          watchWorkspace(workspace);
          return send(200, { workspace: true, checkout: true, revision: digestMap(workspace.base), location: workspace.root });
        } finally { busy = false; }
      }
      if (req.url === "/materialize") {
        if (d.consent !== true || project || busy) return send(409, { error: "Workspace already exists or consent is missing." });
        busy = true;
        const projectId = session.projectId;
        try {
          const files = decodeFiles(d.files);
          const root = await materialize(canonical, files);
          if (session !== authorizedSession) return send(403, { error: "Authorization revoked. Workspace copy retained for review: " + root });
          const workspace = { root, base: files, changed: false, requests: new Map() };
          workspaces.set(projectId, workspace);
          try { await saveRegistry(canonical, workspaces); } catch (error) { workspaces.delete(projectId); throw error; }
          watchWorkspace(workspace);
          return send(200, { workspace: true, revision: digestMap(files), location: root });
        } finally { busy = false; }
      }
      if (!project) return send(409, { error: "Authorize a native workspace first." });
      if (req.url === "/recovery-plan" || req.url === "/recover") {
        if (busy) return send(409, { error: "Workspace operation in progress." });
        busy = true;
        try {
          const entry = (await pendingJournals(canonical, session.projectId, project.root)).find(j => j.id === d.id);
          if (!entry) return send(404, { error: "Recovery journal not found." });
          const disk = await listFiles(project.root, project.checkout), journal = entry.journal;
          const conflicts = journal.changes.filter(c => {
            const current = disk.get(c.name)?.revision ?? null;
            return current !== c.before && current !== c.after;
          }).map(c => c.name);
          const revision = digestMap(disk);
          if (req.url === "/recovery-plan") return send(200, { revision, conflicts, files: journal.changes.map(c => c.name) });
          if (d.consent !== true || d.revision !== revision || conflicts.length) return send(409, { error: "Recovery requires a fresh review without conflicting changes." });
          if ([...processes.items.values()].some(p => p.state === "running")) return send(409, { error: "Stop owned processes before recovery." });
          for (const change of journal.changes) {
            if (session !== authorizedSession) throw new Error("Recovery authorization revoked.");
            const current = disk.get(change.name)?.revision ?? null;
            if (current === change.before) continue;
            if (change.before) {
              const bytes = await readBytes(entry.dir, change.name);
              if (hash(bytes) !== change.before) throw new Error("Recovery backup failed verification.");
              await writeAtomic(project.root, change.name, bytes, current);
            } else {
              const bytes = await readBytes(project.root, change.name);
              if (hash(bytes) !== current) throw new Error("Recovery revision conflict.");
              const { checkedPath } = await import("./workspace.mjs");
              await unlink(await checkedPath(project.root, change.name));
            }
          }
          project.base = decodeBase(journal.base);
          await saveRegistry(canonical, workspaces);
          await writeRecord(path.join(entry.dir, ".runium-journal.json"), { ...journal, state: "rolled-back" });
          return send(200, { ok: true });
        } finally { busy = false; }
      }
      if (req.url === "/inspect") {
        const files = await listFiles(project.root, project.checkout);
        const pkg = files.get("package.json");
        const parsed = pkg ? JSON.parse(pkg.bytes.toString()) : {};
        const scripts = Object.fromEntries(Object.entries(parsed.scripts || {}).filter(([k,v]) => ["server","dev","test","build"].includes(k) && typeof v === "string"));
        const manager = files.has("pnpm-lock.yaml") && !files.has("package-lock.json") ? "pnpm" : files.has("package-lock.json") && !files.has("pnpm-lock.yaml") ? "npm" : null;
        return send(200, { scripts, manager, revision: digestMap(files), packageRevision: pkg?.revision, installed: !!project.installed });
      }
      if (project.checkout && (req.url === "/sync-plan" || req.url === "/sync"))
        return send(409, { error: "Checkout snapshots cannot synchronize to browser projects." });
      if (req.url === "/sync-plan" || req.url === "/sync") {
        if (busy) return send(409, { error: "Workspace operation in progress." });
        busy = true;
        try {
          const browser = decodeFiles(d.files), disk = await listFiles(project.root, project.checkout);
          if (req.url === "/sync" && (await pendingJournals(canonical, session.projectId, project.root)).length)
            return send(409, { error: "Resolve the pending recovery journal before synchronizing." });
          for (const [name, file] of disk) {
            const source = browser.get(name)?.revision === file.revision ? browser.get(name) : project.base.get(name);
            if (source?.revision === file.revision && source.dataUrl) file.dataUrl = source.dataUrl;
          }
          const plan = compare(project.base, browser, disk);
          const revision = hash(digestMap(browser) + digestMap(disk) + digestMap(project.base));
          if (req.url === "/sync-plan") {
            // Review only needs native versions of incoming and conflicting files.
            const reviewNames = new Set([...plan.incoming, ...plan.conflicts]);
            const reviewFiles = new Map([...disk].filter(([name]) => reviewNames.has(name)));
            return send(200, { ...plan, revision, incomingFiles: serialize(reviewFiles) });
          }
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
          const changes = [...new Set([...disk.keys(), ...result.keys()])].filter(name => disk.get(name)?.revision !== result.get(name)?.revision)
            .map(name => ({ name, before: disk.get(name)?.revision ?? null, after: result.get(name)?.revision ?? null }));
          const journal = { version: 1, state: "pending", projectId: session.projectId, directory: path.basename(project.root), base: encodeBase(project.base), changes };
          try {
            for (const change of changes) if (change.before) await writeAtomic(recovery, change.name, disk.get(change.name).bytes, null);
            await writeRecord(path.join(recovery, ".runium-journal.json"), journal);
            let written = 0;
            for (const name of new Set([...disk.keys(), ...result.keys()])) {
              if (session !== authorizedSession) throw new Error("Synchronization authorization revoked.");
              const before = disk.get(name)?.revision ?? null, after = result.get(name);
              if (before === (after?.revision ?? null)) continue;
              if (after) await writeAtomic(project.root, name, after.bytes, before);
              else {
                const current = await readBytes(project.root, name);
                if (hash(current) !== before) throw new Error("Workspace revision conflict: " + name);
                const { checkedPath } = await import("./workspace.mjs");
                await unlink(await checkedPath(project.root, name));
              }
              if (++written >= interruptAfterWrites) throw new Error("Injected interruption.");
            }
            project.base = result;
            await saveRegistry(canonical, workspaces);
            await writeRecord(path.join(recovery, ".runium-journal.json"), { ...journal, state: "complete" });
          } catch { return send(409, { error: "Synchronization interrupted. Review recovery " + path.basename(recovery) }); }
          project.changed = false;
          return send(200, { files: serialize(result), revision: digestMap(result), recovery });
        } finally { busy = false; }
      }
      if (req.url === "/start") {
        if ((await pendingJournals(canonical, session.projectId, project.root)).length) return send(409, { error: "Resolve pending recovery before starting operations." });
        if (typeof d.requestId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(d.requestId)) return send(400, { error: "A request identifier is required." });
        const fingerprint = hash(JSON.stringify([d.kind, d.revision, d.packageRevision]));
        const previous = project.requests?.get(d.requestId);
        if (previous) return previous === fingerprint && d.consent === true ? send(200, { id: d.requestId }) : send(409, { error: "Request identifier already used." });
        if (d.consent !== true || busy || !["install","server","dev","test","build"].includes(d.kind)) return send(400, { error: "Explicit operation approval required." });
        if ((project.requests?.size ?? 0) >= 1000) return send(429, { error: "Operation request limit reached." });
        busy = true;
        try {
        const files = await listFiles(project.root, project.checkout), pkg = files.get("package.json");
        if (!pkg || pkg.revision !== d.packageRevision || digestMap(files) !== d.revision) return send(409, { error: "Project changed. Inspect and approve again." });
        const parsed = JSON.parse(pkg.bytes.toString()), manager = files.has("pnpm-lock.yaml") && !files.has("package-lock.json") ? "pnpm" : files.has("package-lock.json") && !files.has("pnpm-lock.yaml") ? "npm" : null;
        if (!manager) return send(400, { error: "A single supported lockfile is required." });
        await validatePackageInputs(project.root, files, manager);
        const dependencyRevision = digestMap(new Map([...files].filter(([name]) =>
          name === "package.json" || name.endsWith("/package.json") || name === "pnpm-workspace.yaml" ||
          name === "pnpm-lock.yaml" || name === "package-lock.json")));
        if (d.kind !== "install" && project.installedRevision !== dependencyRevision)
          return send(409, { error: "Install the current dependency revision before running scripts." });
        const [command, args] = operationCommand(d.kind, manager, parsed.scripts, manager === "pnpm" && files.has("pnpm-workspace.yaml"));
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
        const item = await processes.start(id, command, args, project.root, path.join(canonical, "runtime-home"), env, d.kind);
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
  return { server, close: () => {
    if (closePromise) return closePromise;
    closing = true;
    session = null;
    clearInterval(timer);
    closePromise = (async () => {
      const drained = new Promise(resolve => server.close(resolve));
      await processes.stopAll();
      await drained;
      await processes.stopAll();
      for (const p of workspaces.values()) p.watcher?.close();
    })();
    return closePromise;
  } };
}
if (process.argv[1] && new URL(import.meta.url).pathname === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), parent = args[args.indexOf("--root") + 1], origin = args[args.indexOf("--origin") + 1];
  if (!args.includes("--experimental") || !args.includes("--root") || !args.includes("--origin")) {
    console.error("Usage: node experimental/native-runtime/server.mjs --experimental --root PRIVATE_DIRECTORY --origin http://127.0.0.1:5192"); process.exit(1);
  }
  const checkouts = args.flatMap((arg, i) => arg === "--checkout" && args[i + 1] && !args[i + 1].startsWith("--") ? [args[i + 1]] : []);
  const service = await startNativeService({ parent, origin, checkouts, onReady: (code, port) => console.log("Native Runtime on 127.0.0.1:" + port + "\nPairing code: " + code) });
  for (const signal of ["SIGINT","SIGTERM"]) process.once(signal, () => { void service.close().finally(() => process.exit()); });
}
