// Trusted, private fixture only. No hosted/native public capability is enabled.
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { startNativeService } from "../experimental/native-runtime/server.mjs";

const fixture = path.resolve("experimental/native-runtime/fixtures/tasks");
const origin = "http://127.0.0.1:5192";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const assert = (value, message) => { if (!value) throw Error(message); };
async function collect(dir, prefix = "") {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const name = prefix + entry.name, location = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await collect(location, name + "/"));
    else files.push({ name, content: await readFile(location, "utf8") });
  }
  return files;
}
const original = await collect(fixture);
const results = [];
for (let iteration = 1; iteration <= 3; iteration++) {
  const parent = await mkdtemp(path.join(tmpdir(), "runium-iv-native-"));
  const record = { iteration, cache: "fresh private home; second install warm", operations: [], checks: {}, failures: [] };
  let service, code, base, token;
  const projectId = "dogfood-iv-" + iteration;
  const post = async (route, body = {}) => {
    const response = await fetch(base + route, { method: "POST", headers: {
      origin, "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}),
    }, body: JSON.stringify({ projectId, ...body }), signal: AbortSignal.timeout(30000) });
    const result = await response.json();
    if (!response.ok) throw Error(route + ": " + result.error);
    return result;
  };
  const wait = async (id, ready = false) => {
    const deadline = Date.now() + 600000;
    while (Date.now() < deadline) {
      const operation = (await post("/status")).operations.find(p => p.id === id);
      if (operation && (ready ? operation.ready : operation.state !== "running")) return operation;
      if (operation && operation.state !== "running") throw Error("Operation ended before ready: " + JSON.stringify(operation));
      await delay(500);
    }
    throw Error("Replay timed out");
  };
  const start = async kind => {
    const inspect = await post("/inspect");
    const { randomUUID } = await import("node:crypto");
    const { id } = await post("/start", { kind, requestId: randomUUID(), revision: inspect.revision,
      packageRevision: inspect.packageRevision, consent: true });
    const operation = await wait(id, ["server", "dev"].includes(kind));
    record.operations.push(JSON.parse(JSON.stringify(operation).replaceAll(parent, "<private-workspace>")));
    if (!["server", "dev"].includes(kind)) assert(operation.state === "exited" && operation.exitCode === 0, kind + " failed: " + operation.stderr);
    return operation;
  };
  try {
    service = await startNativeService({ parent, origin, port: 0, onReady: (c, port) => { code = c; base = "http://127.0.0.1:" + port; } });
    token = (await post("/pair", { code })).token;
    record.checks.pairing = true;
    const workspace = await post("/materialize", { files: original, consent: true });
    record.checks.workspace = true;
    const baseline = (await post("/status")).operations.filter(p => p.state === "running").length;
    await start("install");
    await start("install");
    let server = await start("server"), dev = await start("dev");
    const preview = dev.preview;
    const html = await fetch(preview).then(r => r.text());
    assert(html.includes("root"), "Preview did not serve the application");
    const response = await fetch(preview + "/api/tasks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "Persistent replay " + iteration }) });
    assert(response.status === 201, "Task creation failed");
    record.checks.previewAndDatabase = true;
    const edited = original.map(f => f.name === "src/main.jsx" ? { ...f, content: f.content.replace("Task workspace", "Edited task workspace") } :
      f.name === "app.mjs" ? { ...f, content: f.content.replace('app.get("/health",', 'app.get(["/health", "/api/health"],').replace('status: "ok"', 'status: "ready"') } : f);
    const plan = await post("/sync-plan", { files: edited });
    await post("/sync", { files: edited, revision: plan.revision, choices: {}, consent: true });
    const transformed = await fetch(preview + "/src/main.jsx").then(r => r.text());
    assert(transformed.includes("Edited task workspace"), "Frontend hot reload not observed");
    record.checks.frontendEdit = true;
    await post("/stop", { id: dev.id }); await post("/stop", { id: server.id });
    server = await start("server"); dev = await start("dev");
    assert((await fetch(dev.preview + "/api/health").then(r => r.json())).status === "ready", "Backend edit not active");
    const tasks = await fetch(dev.preview + "/api/tasks").then(r => r.json());
    assert(tasks.some(t => t.title === "Persistent replay " + iteration), "Database did not survive restart");
    record.checks.backendEditAndPersistence = true;
    await start("test"); await start("build");
    await post("/disconnect"); token = undefined;
    token = (await post("/pair", { code })).token;
    const status = await post("/status");
    record.checks.ownedRunningBefore = baseline;
    record.checks.ownedRunningAfter = status.operations.filter(p => p.state === "running").length;
    assert(record.checks.ownedRunningAfter === baseline, "Owned operations remain running");
    assert(status.operations.some(p => p.kind === "install" && p.finished), "Diagnostics missing after reconnect");
    record.checks.diagnosticsAfterReconnect = true;
    record.checks.shutdown = true;
    await post("/disconnect"); token = undefined;
    record.checks.workspace = Boolean(workspace.location);
  } catch (error) { record.failures.push(String(error.message).slice(0, 4000)); process.exitCode = 1; }
  finally {
    if (service) await service.close().catch(() => {});
    await rm(parent, { recursive: true, force: true });
    results.push(record);
  }
}
const evidence = { platform: process.platform, node: process.version, fixtureFiles: original.length, results,
  limitation: "Counts cover companion-owned tracked process groups. Deliberately detached descendants are outside ownership." };
const json = JSON.stringify(evidence, null, 2);
if (process.argv[2]) await writeFile(process.argv[2], json + "\n");
console.log(json);
