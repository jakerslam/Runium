import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { spawn, type ChildProcess } from "node:child_process";

let directory: string;
let child: ChildProcess;
let base: string;
let code: string;
let admin: string;
const origin = "http://127.0.0.1:5173";
beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "runium-mcp-security-"));
  const listener = createServer();
  await new Promise<void>(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = (listener.address() as { port: number }).port;
  await new Promise<void>(resolve => listener.close(() => resolve()));
  base = "http://127.0.0.1:" + port;
  child = spawn(process.execPath, [resolve("mcp/companion.mjs"), "serve"], {
    env: { ...process.env, HOME: directory, RUNIUM_MCP_PORT: String(port), RUNIUM_MCP_ORIGINS: origin },
    stdio: ["ignore", "ignore", "pipe"],
  });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Companion startup timed out")), 10000);
    child.stderr?.on("data", chunk => { if (String(chunk).includes("listening")) { clearTimeout(timer); resolve(); } });
    child.once("exit", () => { clearTimeout(timer); reject(Error("Companion exited")); });
  });
  const session = JSON.parse(await readFile(join(directory, ".runium-mcp", "session.json"), "utf8")) as { code: string; admin: string };
  code = session.code; admin = session.admin;
}, 15000);
afterAll(async () => {
  if (child && child.exitCode === null) {
    const stopped = new Promise<void>(resolve => child.once("exit", () => resolve()));
    child.kill(); await stopped;
  }
  if (directory) await rm(directory, { recursive: true, force: true });
});
async function post(path: string, body: object, headers: Record<string, string> = {}) {
  return fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
}
it("rejects untrusted origins and invalid codes, scopes a session and revokes it", async () => {
  const pair = { code, projectId: "disposable-project", name: "Disposable", mode: "read" };
  expect((await post("/pair", pair, { Origin: "https://untrusted.example" })).status).toBe(403);
  expect((await post("/pair", { ...pair, code: "0".repeat(64) }, { Origin: origin })).status).toBe(403);
  const paired = await post("/pair", pair, { Origin: origin });
  expect(paired.status).toBe(200);
  const { token } = await paired.json() as { token: string };
  expect((await post("/pair", pair, { Origin: origin })).status).toBe(403);
  expect((await post("/poll", {}, { Origin: origin, Authorization: "Bearer invalid" })).status).toBe(403);
  expect((await post("/agent", { tool: "build_project", input: {} }, { Authorization: "Bearer " + admin })).status).toBe(403);
  expect((await post("/disconnect", {}, { Origin: origin, Authorization: "Bearer " + token })).status).toBe(200);
  expect((await post("/poll", {}, { Origin: origin, Authorization: "Bearer " + token })).status).toBe(403);
  expect((await post("/agent", { tool: "get_workspace_info", input: {} }, { Authorization: "Bearer " + admin })).status).toBe(409);
});
