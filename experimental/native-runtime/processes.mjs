import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
const exec = promisify(execFile);
export function cleanEnv(home, userConfig, extra = {}) {
  return { PATH: process.env.PATH || "/usr/bin:/bin", HOME: home, TMPDIR: home,
    CI: "1", COREPACK_ENABLE_NETWORK: "0", npm_config_userconfig: userConfig,
    npm_config_globalconfig: "/dev/null", npm_config_ignore_scripts: "true",
    npm_config_enable_pre_post_scripts: "false", npm_config_verify_deps_before_run: "error",
    npm_config_manage_package_manager_versions: "false", ...extra };
}
export async function prepareEnvironment(home, extra = {}) {
  await mkdir(home, { recursive: true, mode: 0o700 });
  const directory = await mkdtemp(path.join(home, ".runium-npm-"));
  const config = path.join(directory, "npmrc");
  try { await writeFile(config, "", { mode: 0o600, flag: "wx" }); }
  catch (error) { await rm(directory, { recursive: true, force: true }); throw error; }
  return { env: cleanEnv(home, config, extra), dispose: () => rm(directory, { recursive: true, force: true }) };
}
export async function detectTools(home) {
  const prepared = await prepareEnvironment(home);
  try { return await Promise.all(Object.entries({ node: ["node", "--version"], npm: ["npm", "--version"],
    pnpm: ["pnpm", "--version"], python: ["python3", "--version"], git: ["git", "--version"], docker: ["docker", "--version"] })
    .map(async ([name, [bin, arg]]) => {
      try {
        const { stdout, stderr } = await exec(bin, [arg], { cwd: home, env: prepared.env, timeout: 3000, maxBuffer: 8192 });
        return { name, available: true, version: (stdout || stderr).trim().slice(0, 100) };
      } catch { return { name, available: false, version: null }; }
    })); } finally { await prepared.dispose(); }
}
export function operationCommand(kind, manager, scripts, workspace = false) {
  if (!["npm", "pnpm"].includes(manager)) throw new Error("Unsupported package manager.");
  if (kind === "install") return manager === "npm"
    ? ["npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"]]
    : ["pnpm", ["install", ...(workspace ? [] : ["--ignore-workspace"]), "--frozen-lockfile", "--ignore-scripts", "--ignore-pnpmfile"]];
  if (!["server", "dev", "test", "build"].includes(kind) || typeof scripts?.[kind] !== "string" || !scripts[kind].trim())
    throw new Error("Project script is unavailable.");
  if (kind === "dev" && scripts.dev !== "vite" && !(workspace && /^node scripts\/version\.mjs && node scripts\/prepare\.mjs && vite --host 0\.0\.0\.0$/.test(scripts.dev))) throw new Error("Preview requires the supported Vite dev script.");
  if (kind === "server" && scripts.server !== "node server.mjs") throw new Error("Backend requires the supported server script.");
  return [manager, manager === "pnpm" ? [...(workspace ? [] : ["--ignore-workspace"]), "run", kind] : ["run", kind]];
}
export async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

const LIMIT = 16000;
export function sanitizeOutput(text) {
  return String(text).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, "$1[redacted]@")
    .replace(/\b(Bearer|Basic)\s+[a-z0-9+/=._-]+/gi, "$1 [redacted]")
    .replace(/((?:["']?)(?:[\w.-]*(?:token|password|secret|api[_-]?key|authorization|_auth)[\w.-]*)(?:["']?)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi, "$1[redacted]")
    .replace(/\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,})\b/g, "[redacted]")
    .slice(-LIMIT);
}
export class OwnedProcesses {
  constructor({ timeoutMs = 600000 } = {}) { this.items = new Map(); this.timeoutMs = timeoutMs; }
  async start(id, command, args, cwd, home, env = {}, kind) {
    if (process.platform === "win32") throw new Error("Process groups are only supported on POSIX in this experiment.");
    if (this.items.has(id)) throw new Error("Operation identifier already exists.");
    for (const [key, value] of this.items) if (value.state !== "running" && this.items.size >= 32) this.items.delete(key);
    if (this.items.size >= 32 || [...this.items.values()].filter(p => p.state === "running").length >= 8) throw new Error("Process limit reached.");
    const prepared = await prepareEnvironment(home, env);
    const child = spawn(command, args, { cwd, env: prepared.env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    child.once("close", () => { void prepared.dispose().catch(() => {}); });
    const item = { id, kind, child, state: "running", output: "", stdout: "", stderr: "", started: Date.now(), exitCode: null };
    this.items.set(id, item);
    const append = chunk => { item.output = (item.output + chunk.toString()).slice(-LIMIT); };
    child.stdout.on("data", chunk => { item.stdout = (item.stdout + chunk.toString()).slice(-LIMIT); append(chunk); });
    child.stderr.on("data", chunk => { item.stderr = (item.stderr + chunk.toString()).slice(-LIMIT); append(chunk); });
    if (!["server", "dev"].includes(kind) && this.timeoutMs > 0) {
      item.timer = setTimeout(() => { void this.stop(id, "timeout"); }, this.timeoutMs);
      item.timer.unref();
    }
    child.on("error", e => {
      append(String(e.message)); item.stderr = (item.stderr + String(e.message)).slice(-LIMIT);
      item.state = "failed"; item.finished = Date.now(); item.reason = "spawn-error"; clearTimeout(item.timer);
    });
    child.on("exit", (code, signal) => {
      clearTimeout(item.timer); item.exitCode = code; item.finished = Date.now();
      item.state = item.reason === "timeout" ? "failed" : item.stopping ? "stopped" : code === 0 ? "exited" : "failed";
      item.signal = signal;
      if (child.pid) { try { process.kill(-child.pid, "SIGKILL"); } catch {} }
    });
    return item;
  }
  async stop(id, reason = "cancelled") {
    const item = this.items.get(id);
    if (!item) throw new Error("Unknown owned process.");
    if (item.stopPromise) return item.stopPromise;
    if (item.state !== "running") return;
    item.stopping = true; item.reason = reason;
    item.stopPromise = this.stopProcess(item);
    return item.stopPromise;
  }
  async stopProcess(item) {
    if (item.child.pid) {
      try { process.kill(-item.child.pid, "SIGTERM"); } catch {}
      await new Promise(resolve => setTimeout(resolve, 400));
      if (item.state === "running") {
        try { process.kill(-item.child.pid, "SIGKILL"); } catch {}
        await new Promise(resolve => {
          const timer = setTimeout(resolve, 1000);
          const done = () => { clearTimeout(timer); resolve(); };
          item.child.once("exit", done); item.child.once("error", done);
        });
      }
    }
  }
  async stopAll() { await Promise.all([...this.items.keys()].map(id => this.stop(id, "session-ended"))); }
  snapshot() {
    return [...this.items.values()].map(({ id, state, output, stdout, stderr, started, finished, exitCode, signal, reason, preview, kind, ready }) => ({
      id, state, output: sanitizeOutput(output), stdout: sanitizeOutput(stdout), stderr: sanitizeOutput(stderr), started, finished,
      exitCode, signal, reason, preview: ready && state === "running" ? preview : undefined, kind, ready
    }));
  }
}
