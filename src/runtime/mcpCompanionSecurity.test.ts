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
it("discovery exposes only service metadata and cannot authorize a workspace", async () => {
  expect((await post("/discover", {}, { Origin: "https://untrusted.example" })).status).toBe(403);
  expect((await post("/discover", {})).status).toBe(403);
  const response = await post("/discover", {}, { Origin: origin });
  const discovery = await response.json();
  expect(Object.keys(discovery).sort()).toEqual(["capabilities", "instanceId", "protocolVersion", "service", "version"].sort());
  expect(discovery.service).toBe("runium-companion");
  expect(discovery.capabilities).not.toContain("terminal-approval");
  expect((await post("/connection-request", { key: "a".repeat(64), instanceId: discovery.instanceId,
    projectId: "one", name: "One", mode: "read" }, { Origin: origin })).status).toBe(409);
  expect((await post("/poll", {}, { Origin: origin, Authorization: "Bearer " + discovery.instanceId })).status).toBe(403);
  const status = await post("/admin-status", {}, { Authorization: "Bearer " + admin });
  expect(status.status).toBe(200);
  expect((await post("/admin-stop", {}, { Origin: origin, Authorization: "Bearer " + admin })).status).toBe(403);
});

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

it("isolates agent grants and revocation across simultaneous clients", async () => {
  // The preceding test disconnects its workspace. Obtain the fresh code from the companion.
  const saved = JSON.parse(await readFile(join(directory, ".runium-mcp", "session.json"), "utf8"));
  const pair = await post("/pair", { code: saved.code, projectId: "shared", name: "Shared", mode: "development" }, { Origin: origin });
  const browser = { Origin: origin, Authorization: "Bearer " + (await pair.json()).token };
  const register = async (name: string) => {
    const response = await post("/register", { name }, { Authorization: "Bearer " + admin });
    expect(response.status).toBe(200);
    return (await response.json()).token as string;
  };
  const first = await register("Codex A"), second = await register("Codex B");
  expect(first).not.toBe(second);
  const agent = (token: string) => ({ Authorization: "Bearer " + token });
  expect((await post("/agent", { tool: "list_files", input: {} }, agent(first))).status).toBe(403);
  const listing = await (await post("/poll", {}, browser)).json();
  const [a, b] = listing.agents;
  expect((await post("/grant", { id: a.id, mode: "read" }, browser)).status).toBe(200);
  expect((await post("/grant", { id: b.id, mode: "review" }, browser)).status).toBe(200);
  expect((await post("/agent", { tool: "propose_file_changes", input: {} }, agent(first))).status).toBe(403);
  const pendingFirst = post("/agent", { tool: "list_files", input: {} }, agent(first));
  const pendingSecond = post("/agent", { tool: "list_files", input: {} }, agent(second));
  let requests: any[] = [];
  for (let i = 0; i < 30 && requests.length < 2; i++) {
    const response = await (await post("/poll", {}, browser)).json();
    if (response.request) requests.push(response.request);
    else await new Promise(resolve => setTimeout(resolve, 10));
  }
  expect(requests.map(r => r.clientId).sort()).toEqual([a.id, b.id].sort());
  expect((await post("/revoke", { id: a.id }, browser)).status).toBe(200);
  expect((await pendingFirst).status).toBe(504);
  const secondRequest = requests.find(r => r.clientId === b.id);
  expect((await post("/result", { id: secondRequest.id, result: ["safe.js"] }, browser)).status).toBe(200);
  expect((await pendingSecond).status).toBe(200);
  expect((await post("/grant", { id: b.id, mode: "read" }, browser)).status).toBe(200);
  expect((await post("/agent", { tool: "propose_file_changes", input: {} }, agent(second))).status).toBe(403);
  expect((await post("/agent", { tool: "list_files", input: {} }, agent(first))).status).toBe(403);
  expect((await post("/disconnect", {}, browser)).status).toBe(200);
  expect((await post("/agent", { tool: "list_files", input: {} }, agent(second))).status).toBe(409);
});
