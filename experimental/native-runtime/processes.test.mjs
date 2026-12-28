import { describe, it, expect } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { prepareEnvironment, OwnedProcesses, sanitizeOutput } from "./processes.mjs";

const execute = promisify(execFile);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
describe.skipIf(process.platform === "win32")("owned process groups", () => {
  it("runs npm ci with isolated configuration", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "runium-npm-config-"));
    let prepared;
    try {
      await writeFile(path.join(home, ".npmrc"), "registry=https://example.invalid/\n");
      prepared = await prepareEnvironment(home);
      const project = path.join(home, "project");
      await mkdir(project);
      const registry = await execute("npm", ["config", "get", "registry"], { cwd: project, env: prepared.env });
      expect(registry.stdout.trim()).toBe("https://registry.npmjs.org/");
      const pkg = { name: "fixture", version: "1.0.0" };
      await writeFile(path.join(project, "package.json"), JSON.stringify(pkg));
      await writeFile(path.join(project, "package-lock.json"), JSON.stringify({
        ...pkg, lockfileVersion: 3, packages: { "": pkg },
      }));
      const result = await execute("npm", ["ci", "--offline", "--ignore-scripts", "--no-audit", "--no-fund"],
        { cwd: project, env: prepared.env, timeout: 15000 });
      expect(result.stdout).toContain("up to date");
    } finally { await prepared?.dispose(); await rm(home, { recursive: true, force: true }); }
  });
  it("waits for the same termination when stop and disconnect overlap", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "runium-overlap-test-"));
    const owned = new OwnedProcesses();
    try {
      const item = await owned.start("stubborn", process.execPath, ["-e",
        'process.on("SIGTERM",()=>{}); console.log("ready"); setInterval(()=>{},1000)'], home, home);
      for (let i = 0; i < 100 && !item.stdout.includes("ready"); i++) await delay(30);
      expect(item.stdout).toContain("ready");
      const stopping = owned.stop("stubborn");
      await owned.stopAll();
      expect(item.state).toBe("stopped");
      await stopping;
    } finally { await owned.stopAll(); await rm(home, { recursive: true, force: true }); }
  });
  it("reports a port conflict without stopping the unrelated listener", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "runium-port-test-"));
    const listener = net.createServer();
    await new Promise(resolve => listener.listen(0, "127.0.0.1", resolve));
    const port = listener.address().port, owned = new OwnedProcesses();
    try {
      const program = 'require("node:net").createServer().listen(' + port + ',"127.0.0.1")';
      const item = await owned.start("conflict", process.execPath, ["-e", program], home, home);
      for (let i = 0; i < 100 && item.state === "running"; i++) await delay(30);
      expect(item.state).toBe("failed");
      expect(item.stderr).toContain("EADDRINUSE");
      await owned.stopAll();
      expect(listener.listening).toBe(true);
    } finally { await owned.stopAll(); await new Promise(resolve => listener.close(resolve)); await rm(home, { recursive: true, force: true }); }
  });
  it("captures streams and stops its own descendants", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "runium-process-test-"));
    const owned = new OwnedProcesses();
    try {
      const program = 'const {spawn}=require("node:child_process"); const child=spawn(process.execPath,["-e","setInterval(()=>{},1000)"],{stdio:"ignore"}); console.log("child="+child.pid); console.error("token=private"); setInterval(()=>{},1000);';
      const item = await owned.start("fixture", process.execPath, ["-e", program], home, home);
      for (let i = 0; i < 100 && !item.stdout.includes("child="); i++) await delay(30);
      const pid = Number(item.stdout.match(/child=(\d+)/)?.[1]);
      expect(pid).toBeGreaterThan(0);
      // stdout and stderr are separate pipes, so the redacted token can arrive after the child pid.
      for (let i = 0; i < 100 && !owned.snapshot()[0].stderr.includes("[redacted]"); i++) await delay(30);
      expect(owned.snapshot()[0].stderr).toContain("[redacted]");
      expect(owned.snapshot()[0].stderr).not.toContain("private");
      await owned.stop("fixture");
      for (let i = 0; i < 50 && item.state === "running"; i++) await delay(30);
      expect(item.state).toBe("stopped");
      const alive = async () => {
        try { const { stdout } = await execute("ps", ["-o", "stat=", "-p", String(pid)]); return !!stdout.trim() && !stdout.trim().startsWith("Z"); }
        catch { return false; }
      };
      for (let i = 0; i < 50 && await alive(); i++) await delay(30);
      expect(await alive()).toBe(false);
    } finally { await owned.stopAll(); await rm(home, { recursive: true, force: true }); }
  });
});

describe("native operation diagnostics", () => {
  it("redacts credentials and bounds output", () => {
    const output = sanitizeOutput("x".repeat(20000) + '\nAuthorization: Bearer abcdef123\napi_key="private value"\nhttps://user:pass@example.com');
    expect(output.length).toBeLessThanOrEqual(16000);
    expect(output).not.toContain("abcdef123");
    expect(output).not.toContain("private value");
    expect(output).not.toContain("user:pass");
  });
  it.skipIf(process.platform === "win32")("retains failed and timed-out operation metadata", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "runium-diagnostics-"));
    const owned = new OwnedProcesses({ timeoutMs: 150 });
    try {
      await owned.start("missing", "/runium-nonexistent-command", [], home, home, {}, "install");
      await owned.start("slow", process.execPath, ["-e", "setInterval(()=>{},1000)"], home, home, {}, "test");
      for (let i = 0; i < 100 && owned.snapshot().some(p => p.state === "running"); i++) await delay(30);
      const [missing, slow] = owned.snapshot();
      expect(missing).toMatchObject({ id: "missing", kind: "install", state: "failed", reason: "spawn-error" });
      expect(missing.stderr).toContain("ENOENT");
      expect(slow).toMatchObject({ id: "slow", kind: "test", state: "failed", reason: "timeout" });
      expect(slow.finished).toBeGreaterThanOrEqual(slow.started);
    } finally { await owned.stopAll(); await rm(home, { recursive: true, force: true }); }
  });
});
