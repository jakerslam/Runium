import { describe, it, expect } from "vitest";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { startNativeService, localOrigin } from "./server.mjs";
import { operationCommand } from "./processes.mjs";

describe("private native service", () => {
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
      const files = [{ name: "a.txt", content: "first" }];
      const workspace = await (await post("/materialize", { consent: true, files })).json();
      expect(await readFile(path.join(workspace.location, "a.txt"), "utf8")).toBe("first");
      expect((await post("/status", { projectId: "other" })).status).toBe(403);
      await writeFile(path.join(workspace.location, "a.txt"), "native");
      const edited = [{ name: "a.txt", content: "browser" }];
      const plan = await (await post("/sync-plan", { files: edited })).json();
      expect(plan.conflicts).toEqual(["a.txt"]);
      expect((await post("/sync", { files: edited, revision: plan.revision, consent: true })).status).toBe(409);
      const synced = await (await post("/sync", { files: edited, revision: plan.revision, consent: true, choices: { "a.txt": "native" } })).json();
      expect(synced.files[0].content).toBe("native");
      expect((await post("/disconnect", {})).status).toBe(200);
      expect((await post("/status", {})).status).toBe(403);
    } finally { await service.close(); await rm(parent, { recursive: true, force: true }); }
  });
});
