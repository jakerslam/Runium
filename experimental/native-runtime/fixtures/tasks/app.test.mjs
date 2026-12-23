import { test, expect } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApp } from "./app.mjs";
test("validates, persists, updates and deletes tasks across reopen", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "runium-task-test-")), db = path.join(dir, "tasks.sqlite");
  let instance, server, base;
  async function open() {
    instance = createApp(db);
    server = await new Promise(resolve => { const s = instance.app.listen(0, "127.0.0.1", () => resolve(s)); });
    base = "http://127.0.0.1:" + server.address().port;
  }
  async function close() { await new Promise(resolve => server.close(resolve)); instance.close(); }
  const send = (method, url, body) => fetch(base + url, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    await open();
    expect((await send("POST", "/api/tasks", { title: " " })).status).toBe(400);
    expect((await send("POST", "/api/tasks", { title: "Ship" })).status).toBe(201);
    await close(); await open();
    expect((await (await send("GET", "/api/tasks")).json())[0].title).toBe("Ship");
    expect((await send("PUT", "/api/tasks/1", { title: "Shipped", done: true })).status).toBe(200);
    expect((await send("DELETE", "/api/tasks/1")).status).toBe(204);
  } finally { if (server?.listening) await close(); await rm(dir, { recursive: true, force: true }); }
});
