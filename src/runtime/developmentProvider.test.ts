import { describe, expect, it, vi } from "vitest";
import { acceptObservation, DevelopmentError, browserDevelopmentProvider, excludedNativePath, type AuthorizedDevelopmentProvider,
  type DevelopmentProcess, type WorkspaceInspection, type WorkspaceFile, type DevelopmentOperation } from "./developmentProvider";

// Test-only provider. It has no transport or public entry point.
class SimulatedProvider implements AuthorizedDevelopmentProvider {
  files: WorkspaceFile[] = [];
  revision = 0;
  connected = true;
  authorized = true;
  latency = 1;
  operations = new Map<string, DevelopmentProcess>();
  capabilities() { return { workspace: true, dependencyInstall: false, processes: true, preview: false, cancellation: true }; }
  async status() { return this.authorized ? "ready" as const : "setup" as const; }
  async wait() {
    await new Promise(resolve => setTimeout(resolve, this.latency));
    if (!this.connected) throw new DevelopmentError("disconnected", "Connection interrupted");
    if (!this.authorized) throw new DevelopmentError("unauthorized", "Session expired");
  }
  async sessionStatus() { await this.wait(); return { workspace: true, nativeChanged: false, watchUnavailable: false, recoveries: [], operations: [...this.operations.values()] }; }
  async recoveryPlan(): Promise<never> { throw new DevelopmentError("unsupported", "No recovery journal"); }
  async recover() { throw new DevelopmentError("unsupported", "No recovery journal"); }
  async tools() { await this.wait(); return { tools: [] }; }
  async materialize(files: WorkspaceFile[]) { await this.wait(); this.files = structuredClone(files); return { location: "simulated" }; }
  async inspect(): Promise<WorkspaceInspection> { await this.wait(); return { scripts: { test: "test" }, manager: null, revision: String(this.revision), installed: false }; }
  async plan(files: WorkspaceFile[]) { await this.wait(); return { conflicts: [], writes: files.map(f => f.name), deletes: [], incoming: [], revision: String(this.revision), incomingFiles: this.files }; }
  async sync(files: WorkspaceFile[], revision: string) {
    await this.wait();
    if (revision !== String(this.revision)) throw new DevelopmentError("conflict", "Stale revision");
    this.files = structuredClone(files); this.revision++;
    return { files: this.files, recovery: "simulated" };
  }
  async start(kind: DevelopmentOperation, inspection: WorkspaceInspection, requestId: string = crypto.randomUUID()) {
    await this.wait();
    if (kind === "install" || kind === "dev") throw new DevelopmentError("unsupported", "Capability unavailable");
    if (inspection.revision !== String(this.revision)) throw new DevelopmentError("conflict", "Stale revision");
    if (!this.operations.has(requestId)) {
      if (this.operations.size >= 2) throw new DevelopmentError("resource-limit", "Operation limit");
      this.operations.set(requestId, { id: requestId, kind, state: "running", output: "", stdout: "", stderr: "", started: Date.now() });
    }
    return { id: requestId };
  }
  async getOperation(id: string) { await this.wait(); return this.operations.get(id); }
  async stop(id: string) { await this.wait(); const op = this.operations.get(id); if (op) op.state = "stopped"; }
  async disconnect() { this.authorized = false; }
}
describe("development provider contracts", () => {
  it("keeps credential files out of native workspace transfers", () => {
    for (const name of [".env.local", "keys/server.pem", "id_ed25519", "config/credentials.json", ".npmrc"])
      expect(excludedNativePath(name), name).toBe(true);
    expect(excludedNativePath("src/app.ts")).toBe(false);
  });
  it("keeps browser capabilities honest", async () => {
    expect(await browserDevelopmentProvider.status()).toBe("browser");
    expect(browserDevelopmentProvider.capabilities().processes).toBe(false);
  });
  it("supports delayed, idempotent operations, interruption and recovery", async () => {
    vi.useFakeTimers();
    const p = new SimulatedProvider();
    const settle = async <T>(promise: Promise<T>) => { const result = promise.then(value => ({ value }), error => ({ error })); await vi.runAllTimersAsync(); return result; };
    try {
      p.latency = 5000;
      await settle(p.materialize([{ name: "a", content: "one" }]));
      const inspected = await settle(p.inspect()); if (!("value" in inspected)) throw inspected.error;
      const inspection = inspected.value;
      const a = await settle(p.start("test", inspection, "request-1"));
      const b = await settle(p.start("test", inspection, "request-1"));
      expect(a).toEqual(b); expect(p.operations.size).toBe(1);
      const op = p.operations.get("request-1")!; op.output = "partial";
      p.connected = false;
      expect(await settle(p.getOperation(op.id))).toMatchObject({ error: { code: "disconnected" } });
      p.connected = true; op.state = "exited"; op.output += " complete";
      expect(await settle(p.getOperation(op.id))).toMatchObject({ value: { state: "exited", output: "partial complete" } });
      p.revision++;
      expect(await settle(p.sync([], "0"))).toMatchObject({ error: { code: "conflict" } });
      expect(await settle(p.start("dev", { ...inspection, revision: "1" }))).toMatchObject({ error: { code: "unsupported" } });
      await settle(p.start("build", { ...inspection, revision: "1" }, "request-2"));
      expect(await settle(p.start("test", { ...inspection, revision: "1" }, "request-3"))).toMatchObject({ error: { code: "resource-limit" } });
      await p.disconnect();
      expect(await settle(p.sessionStatus())).toMatchObject({ error: { code: "unauthorized" } });
    } finally { vi.useRealTimers(); }
  });
  it("ignores out-of-order status and interrupted output observations", () => {
    const latest = { sequence: 4, value: { state: "exited", output: "complete" } };
    expect(acceptObservation(latest, { sequence: 2, value: { state: "running", output: "partial" } })).toBe(latest);
    expect(acceptObservation(latest, { sequence: 5, value: { state: "exited", output: "complete" } }).sequence).toBe(5);
  });
});
