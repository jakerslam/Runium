import { describe, it, expect, vi } from "vitest";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { startNativeService, localOrigin } from "./server.mjs";
import { operationCommand, OwnedProcesses } from "./processes.mjs";

describe("private native service", () => {
  it("revokes an in-flight start and drains processes on shutdown", async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), "native-shutdown-"));
    const origin = "http://127.0.0.1:5192";
    let code, token, base, release, entered, item;
    const ready = new Promise(resolve => { entered = resolve; });
    const gate = new Promise(resolve => { release = resolve; });
    const start = OwnedProcesses.prototype.start;
    const spy = vi.spyOn(OwnedProcesses.prototype, "start").mockImplementation(async function (id, _command, _args, cwd, home, env, kind) {
      entered();
      await gate;
      item = await start.call(this, id, process.execPath, ["-e", "setInterval(()=>{},1000)"], cwd, home, env, kind);
      return item;
    });
    const service = await startNativeService({ parent, origin, port: 0, onReady: (c,p) => { code = c; base = "http://127.0.0.1:" + p; } });
    const post = (route, data) => fetch(base + route, { method: "POST", headers: { origin, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ projectId: "project", ...data }) });
    try {
      token = (await (await post("/pair", { code })).json()).token;
      const pkg = { name: "fixture", version: "1.0.0", private: true };
      const lock = { name: pkg.name, version: pkg.version, lockfileVersion: 3, packages: { "": { name: pkg.name, version: pkg.version } } };
      await post("/materialize", { consent: true, files: [{ name: "package.json", content: JSON.stringify(pkg) }, { name: "package-lock.json", content: JSON.stringify(lock) }] });
      const inspection = await (await post("/inspect", {})).json();
      const request = post("/start", { kind: "install", requestId: crypto.randomUUID(), revision: inspection.revision, packageRevision: inspection.packageRevision, consent: true });
      await ready;
      const closing = service.close();
      release();
      expect((await request).status).toBe(403);
      await closing;
      expect(item.state).toBe("stopped");
      expect(service.close()).toBe(closing);
    } finally { release(); await service.close(); spy.mockRestore(); await rm(parent, { recursive: true, force: true }); }
  });
  it("denies hosted origins and unsupported commands", () => {
    expect(localOrigin("https://runium.vercel.app")).toBe(false);
    expect(() => operationCommand("dev", "pnpm", { dev: "sh evil" })).toThrow();
    expect(() => operationCommand("shell", "npm", {})).toThrow();
  });
  it("requires separate project authorization and preserves conflicts", async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), "native-service-"));
    let code, token, base;
    const origin = "http://127.0.0.1:5192";
    const service = await startNativeService({ parent, origin, port: 0, onReady: (c,p) => { code = c; base = "http://127.0.0.1:" + p; } });
    const post = (route, data, o = origin) => fetch(base + route, { method: "POST", headers: { origin: o, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ projectId: "project", ...data }) });
    try {
      expect((await post("/status", {})).status).toBe(403);
      expect((await post("/pair", { code }, "https://runium.vercel.app")).status).toBe(403);
      token = (await (await post("/pair", { code })).json()).token;
      expect((await post("/materialize", { files: [] })).status).toBe(409);
      const asset = { name: "image.svg", content: "data:image/svg+xml;base64,PHN2Zy8+" };
      const files = [{ name: "a.txt", content: "first" }, asset];
      const workspace = await (await post("/materialize", { consent: true, files })).json();
      expect(await readFile(path.join(workspace.location, "a.txt"), "utf8")).toBe("first");
      expect((await post("/status", { projectId: "other" })).status).toBe(403);
      await writeFile(path.join(workspace.location, "a.txt"), "native");
      const edited = [{ name: "a.txt", content: "browser" }, asset];
      const plan = await (await post("/sync-plan", { files: edited })).json();
      expect(plan.conflicts).toEqual(["a.txt"]);
      expect(plan.incomingFiles).toEqual([{ name: "a.txt", content: "native" }]);
      expect((await post("/sync", { files: edited, revision: plan.revision, consent: true })).status).toBe(409);
      const synced = await (await post("/sync", { files: edited, revision: plan.revision, consent: true, choices: { "a.txt": "native" } })).json();
      expect(synced.files[0].content).toBe("native");
      expect(synced.files.find(f => f.name === asset.name)?.content).toBe(asset.content);
      await writeFile(path.join(workspace.location, "package.json"), JSON.stringify({ scripts: { test: "vitest run" } }));
      await writeFile(path.join(workspace.location, "pnpm-lock.yaml"), "lockfileVersion: '9.0'");
      const inspected = await (await post("/inspect", {})).json();
      await writeFile(path.join(workspace.location, "package.json"), JSON.stringify({ scripts: { test: "changed" } }));
      expect((await post("/start", { kind: "test", requestId: crypto.randomUUID(), consent: true, revision: inspected.revision, packageRevision: inspected.packageRevision })).status).toBe(409);
      expect((await post("/start", { kind: "shell", consent: true })).status).toBe(400);
      expect((await post("/sync-plan", { files: [{ name: "../escape", content: "x" }] })).status).toBe(400);
      expect((await post("/disconnect", {})).status).toBe(200);
      expect((await post("/status", {})).status).toBe(403);
    } finally { await service.close(); await rm(parent, { recursive: true, force: true }); }
  });
  it("deduplicates an accepted operation by request identifier", async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), "native-idempotency-"));
    let code, token, base;
    const origin = "http://127.0.0.1:5192";
    const service = await startNativeService({ parent, origin, port: 0, onReady: (c,p) => { code = c; base = "http://127.0.0.1:" + p; } });
    const post = (route, data) => fetch(base + route, { method: "POST", headers: { origin, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ projectId: "project", ...data }) });
    try {
      token = (await (await post("/pair", { code })).json()).token;
      const pkg = { name: "empty-fixture", version: "1.0.0", private: true };
      const lock = { name: pkg.name, version: pkg.version, lockfileVersion: 3, packages: { "": { name: pkg.name, version: pkg.version } } };
      await post("/materialize", { consent: true, files: [{ name: "package.json", content: JSON.stringify(pkg) }, { name: "package-lock.json", content: JSON.stringify(lock) }] });
      const inspection = await (await post("/inspect", {})).json();
      const request = { kind: "install", requestId: crypto.randomUUID(), revision: inspection.revision, packageRevision: inspection.packageRevision, consent: true };
      expect((await (await post("/start", request)).json()).id).toBe(request.requestId);
      expect((await (await post("/start", request)).json()).id).toBe(request.requestId);
      expect((await post("/start", { ...request, kind: "test" })).status).toBe(409);
      const status = await (await post("/status", {})).json();
      expect(status.operations).toHaveLength(1);
      await post("/disconnect", {});
    } finally { await service.close(); await rm(parent, { recursive: true, force: true }); }
  });
  it("reopens a workspace after interruption and rolls back only reviewed revisions", async () => {
    const parent = await mkdtemp(path.join(os.tmpdir(), "native-recovery-"));
    const origin = "http://127.0.0.1:5192";
    let service, code, token, base;
    async function open(interruptAfterWrites = Infinity) {
      service = await startNativeService({ parent, origin, port: 0, interruptAfterWrites, onReady: (c,p) => { code = c; base = "http://127.0.0.1:" + p; } });
      token = undefined;
    }
    const post = (route, data) => fetch(base + route, { method: "POST", headers: { origin, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) }, body: JSON.stringify({ projectId: "project", ...data }) });
    async function pair() { token = (await (await post("/pair", { code })).json()).token; }
    try {
      await open(1); await pair();
      const files = [{ name: "a.txt", content: "original a" }, { name: "b.txt", content: "original b" }];
      const workspace = await (await post("/materialize", { files, consent: true })).json();
      const edited = files.map(f => ({ ...f, content: "changed " + f.name }));
      const plan = await (await post("/sync-plan", { files: edited })).json();
      expect((await post("/sync", { files: edited, revision: plan.revision, consent: true })).status).toBe(409);
      expect(await readFile(path.join(workspace.location, "a.txt"), "utf8")).toBe("changed a.txt");
      await service.close(); service = null;
      await open(); await pair();
      const status = await (await post("/status", {})).json();
      expect(status.workspace).toBe(true); expect(status.recoveries).toHaveLength(1); expect(status.operations).toEqual([]);
      const id = status.recoveries[0];
      const recovery = await (await post("/recovery-plan", { id })).json();
      expect(recovery.conflicts).toEqual([]);
      await writeFile(path.join(workspace.location, "a.txt"), "external");
      expect((await post("/recover", { id, revision: recovery.revision, consent: true })).status).toBe(409);
      await writeFile(path.join(workspace.location, "a.txt"), "changed a.txt");
      expect((await post("/recover", { id, revision: recovery.revision, consent: true })).status).toBe(200);
      expect(await readFile(path.join(workspace.location, "a.txt"), "utf8")).toBe("original a");
      expect(await readFile(path.join(workspace.location, "b.txt"), "utf8")).toBe("original b");
      expect((await (await post("/status", {})).json()).recoveries).toEqual([]);
    } finally { await service?.close(); await rm(parent, { recursive: true, force: true }); }
  });
});
