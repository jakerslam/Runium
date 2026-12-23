import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir } from "node:fs/promises";
import net from "node:net";
const exec = promisify(execFile);
export function cleanEnv(home, extra = {}) {
  return { PATH: process.env.PATH || "/usr/bin:/bin", HOME: home, TMPDIR: home,
    CI: "1", COREPACK_ENABLE_NETWORK: "0", npm_config_userconfig: "/dev/null",
    npm_config_globalconfig: "/dev/null", npm_config_ignore_scripts: "true",
    npm_config_enable_pre_post_scripts: "false", npm_config_verify_deps_before_run: "error",
    npm_config_manage_package_manager_versions: "false", ...extra };
}
export async function detectTools(home) {
  return Promise.all(Object.entries({ node: ["node", "--version"], npm: ["npm", "--version"],
    pnpm: ["pnpm", "--version"], python: ["python3", "--version"], git: ["git", "--version"], docker: ["docker", "--version"] })
    .map(async ([name, [bin, arg]]) => {
      try {
        const { stdout, stderr } = await exec(bin, [arg], { cwd: home, env: cleanEnv(home), timeout: 3000, maxBuffer: 8192 });
        return { name, available: true, version: (stdout || stderr).trim().slice(0, 100) };
      } catch { return { name, available: false, version: null }; }
    }));
}
export function operationCommand(kind, manager, scripts) {
  if (!["npm", "pnpm"].includes(manager)) throw new Error("Unsupported package manager.");
  if (kind === "install") return manager === "npm"
    ? ["npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"]]
    : ["pnpm", ["install", "--ignore-workspace", "--frozen-lockfile", "--ignore-scripts", "--ignore-pnpmfile"]];
  if (!["server", "dev", "test", "build"].includes(kind) || typeof scripts?.[kind] !== "string" || !scripts[kind].trim())
    throw new Error("Project script is unavailable.");
  if (kind === "dev" && scripts.dev !== "vite") throw new Error("Preview requires the supported Vite dev script.");
  if (kind === "server" && scripts.server !== "node server.mjs") throw new Error("Backend requires the supported server script.");
  return [manager, manager === "pnpm" ? ["--ignore-workspace", "run", kind] : ["run", kind]];
}
export async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
export class OwnedProcesses {
  constructor() { this.items = new Map(); }
  async start(id, command, args, cwd, home, env = {}) {
    if (process.platform === "win32") throw new Error("Process groups are only supported on POSIX in this experiment.");
    for (const [key, value] of this.items) if (value.state !== "running" && this.items.size >= 8) this.items.delete(key);
    if (this.items.size >= 8) throw new Error("Process limit reached.");
    await mkdir(home, { recursive: true, mode: 0o700 });
    const child = spawn(command, args, { cwd, env: cleanEnv(home, env), detached: true, stdio: ["ignore", "pipe", "pipe"] });
    const item = { id, child, state: "running", output: "", stdout: "", stderr: "", started: Date.now(), exitCode: null };
    this.items.set(id, item);
    const append = chunk => { item.output = (item.output + chunk.toString()).slice(-64000); };
    child.stdout.on("data", chunk => { item.stdout = (item.stdout + chunk.toString()).slice(-64000); append(chunk); });
    child.stderr.on("data", chunk => { item.stderr = (item.stderr + chunk.toString()).slice(-64000); append(chunk); });
    child.on("error", e => { append(String(e.message)); item.state = "failed"; });
    child.on("exit", (code, signal) => {
      item.exitCode = code; item.state = item.stopping ? "stopped" : code === 0 ? "exited" : "failed";
      item.signal = signal;
      // Clean up descendants still in the owned group when the leader exits.
      if (child.pid) { try { process.kill(-child.pid, "SIGKILL"); } catch {} }
    });
    return item;
  }
  async stop(id) {
    const item = this.items.get(id);
    if (!item) throw new Error("Unknown owned process.");
    if (item.state !== "running") return;
    item.stopping = true;
    if (item.child.pid) {
      try { process.kill(-item.child.pid, "SIGTERM"); } catch {}
      await new Promise(resolve => setTimeout(resolve, 400));
      try { process.kill(-item.child.pid, "SIGKILL"); } catch {}
    }
  }
  async stopAll() { await Promise.all([...this.items.keys()].map(id => this.stop(id))); }
  snapshot() {
    const redact = text => text.replace(/(token|password|authorization|api[_-]?key)\s*[:=]\s*[^\s]+/gi, "$1=[redacted]");
    return [...this.items.values()].map(({ id, state, output, stdout, stderr, started, exitCode, preview, kind, ready }) => ({
      id, state, output: redact(output), stdout: redact(stdout), stderr: redact(stderr), started, exitCode,
      preview: ready && state === "running" ? preview : undefined, kind, ready
    }));
  }
}
