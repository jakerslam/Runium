import { chromium } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { createHash } from "node:crypto";

const port = process.env.RUNIUM_MCP_PORT || "43128";
const evidenceDir = process.env.RUNIUM_MCP_EVIDENCE_DIR;
if (evidenceDir) await mkdir(evidenceDir, { recursive: true });
const home = await mkdtemp(path.join(os.tmpdir(), "runium-mcp-check-"));
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
  RUNIUM_MCP_ORIGINS: new URL(process.env.RUNIUM_TEST_URL || "http://localhost:5173/").origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: ["ignore", "ignore", "pipe"] });
let browser, client, secondClient;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const code = async () => JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Companion startup timed out.")), 10000);
    companion.stderr.on("data", chunk => {
      if (String(chunk).includes("Runium companion listening")) { clearTimeout(timeout); resolve(); }
    });
    companion.once("error", error => { clearTimeout(timeout); reject(error); });
    companion.once("exit", () => { clearTimeout(timeout); reject(new Error("Companion exited before startup.")); });
  });
  const deniedOrigin = await fetch(`http://127.0.0.1:${port}/pair`, { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: "{}" });
  assert.equal(deniedOrigin.status, 403);
  const deniedAgent = await fetch(`http://127.0.0.1:${port}/agent`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal(deniedAgent.status, 409);
  browser = await chromium.launch({ headless: true, ...(process.env.RUNIUM_TEST_CHROMIUM ? { executablePath: process.env.RUNIUM_TEST_CHROMIUM } : {}) });
  const target = process.env.RUNIUM_TEST_URL || "http://localhost:5173/";
  const context = await browser.newContext();
  if (process.env.RUNIUM_ALLOW_LOOPBACK === "1") {
    await context.grantPermissions(["local-network-access"], { origin: new URL(target).origin });
  }
  const page = await context.newPage();
  if (process.env.RUNIUM_MCP_LARGE_PROJECT === "1") await page.addInitScript(() => {
    const counts = { all: 0, one: 0 };
    Object.assign(window, { mcpExportReads: counts });
    const all = IDBIndex.prototype.getAll, one = IDBObjectStore.prototype.get;
    IDBIndex.prototype.getAll = function (...args) {
      if (this.objectStore.name === "project-file-content") counts.all++;
      return all.apply(this, args);
    };
    IDBObjectStore.prototype.get = function (...args) {
      if (this.name === "project-file-content") counts.one++;
      return one.apply(this, args);
    };
  });
  await page.goto(target);
  if (process.env.RUNIUM_MCP_LARGE_PROJECT === "1") {
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await page.getByRole("button", { name: "Explorer actions" }).click();
    const entries = { "a.js": strToU8("const a = 1;") };
    const size = Number(process.env.RUNIUM_MCP_LARGE_PROJECT_SIZE || "205");
    assert(Number.isInteger(size) && size >= 205 && size <= 5000);
    for (let i = 0; i < size; i++) entries[`bulk/file-${i}.txt`] = strToU8(`source ${i}`);
    await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
      name: "large.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(entries)),
    });
    await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "a.js", exact: true }).waitFor();
    await page.keyboard.press("ControlOrMeta+s");
    await page.getByText("Saved locally", { exact: true }).waitFor();
    await page.waitForTimeout(500);
    await page.reload();
  }
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("button", { name: /External coding agents/ }).click();
  await page.getByRole("button", { name: "Codex" }).click();
  await page.getByText("Connection settings", { exact: true }).click();
  await page.getByLabel("Loopback port").fill(port);
  if (!(await page.getByLabel("Pairing code", { exact: true }).isVisible()))
    await page.getByText("Use a pairing code instead", { exact: true }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill(await code());
  await page.getByRole("button", { name: "Review workspace access" }).click();
  await page.getByRole("combobox", { name: "Project permissions" }).click();
  await page.getByRole("option", { name: /Review/ }).click();
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  if (evidenceDir) await page.screenshot({ path: path.join(evidenceDir, "paired-workspace.png"), fullPage: true });
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  for (const name of ["Pro Dev", "Vibe Code", "Simple Dev"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name, exact: true }).getAttribute("aria-pressed");
  }
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("button", { name: /Workspace paired/ }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  client = new Client({ name: "runium-protocol-check", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
  const tools = await client.listTools();
  assert(tools.tools.some(t => t.name === "read_file"));
  const call = async (name, args = {}) => {
    const response = await client.callTool({ name, arguments: args });
    const text = response.content[0].text;
    if (response.isError) throw new Error(text);
    return JSON.parse(text);
  };
  const grant = async (name, permission) => {
    const card = page.locator("article").filter({ hasText: name });
    if (permission) {
      await card.getByRole("combobox").click();
      await page.getByRole("option", { name: permission }).click();
    }
    await card.getByRole("button", { name: "Authorize agent" }).click();
    await card.getByRole("button", { name: "Revoke access" }).waitFor();
  };
  await client.callTool({ name: "get_workspace_info", arguments: {} });
  await grant("runium-protocol-check", "Review changes");
  const hash = bytes => createHash("sha256").update(bytes).digest("hex");
  const verifyExport = (exported, filePath, content) => {
    const zip = Buffer.from(exported.archiveBase64, "base64"), files = unzipSync(zip);
    assert.deepEqual(Object.keys(files), [filePath]);
    assert.equal(Buffer.from(files[filePath]).toString("utf8"), content);
    assert.equal(exported.archiveSha256, hash(zip));
    assert.deepEqual(exported.files, [{ path: filePath, bytes: files[filePath].byteLength, sha256: hash(files[filePath]) }]);
  };
  if (process.env.RUNIUM_MCP_LARGE_PROJECT === "1") {
    const before = await page.evaluate(() => ({ ...window.mcpExportReads }));
    const next = await call("export_files", { paths: ["bulk/file-204.txt"] });
    const after = await page.evaluate(() => ({ ...window.mcpExportReads }));
    verifyExport(next, "bulk/file-204.txt", "source 204");
    assert.equal(after.all, before.all, "Selected export must not hydrate every file body.");
    assert.equal(after.one - before.one, 1, "Exactly one unopened file body should be read.");
    console.log("Verified bounded export through paired MCP; body reads:", { full: after.all - before.all, selected: after.one - before.one });
  }
  const info = await call("get_workspace_info");
  const structure = await call("list_files");
  assert(structure.files.length);
  const file = await call("read_file", { path: structure.files[0] });
  assert.equal(typeof file.content, "string");
  if (process.env.RUNIUM_MCP_LARGE_PROJECT === "1") {
    const unopened = await call("read_file", { path: "bulk/file-204.txt" });
    assert.equal(unopened.content, "source 204");
  }
  secondClient = new Client({ name: "runium-second-protocol-check", version: "1.0.0" });
  await secondClient.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
  await secondClient.callTool({ name: "get_workspace_info", arguments: {} });
  await grant("runium-second-protocol-check");
  const [firstSession, secondSession] = await Promise.all([
    call("get_workspace_info"),
    secondClient.callTool({ name: "get_workspace_info", arguments: {} }).then(result => {
      if (result.isError) throw new Error(result.content[0]?.text ?? "Second client request failed.");
      return JSON.parse(result.content[0].text);
    }),
  ]);
  assert.equal(firstSession.projectId, secondSession.projectId, "Both local clients address the one shared paired project.");
  assert.equal(firstSession.revision, secondSession.revision, "Concurrent readers observe the same workspace revision.");
  if (evidenceDir) await page.screenshot({ path: path.join(evidenceDir, "shared-agent-session.png"), fullPage: true });
  const proposal = await call("propose_file_changes", { revision: info.revision, changes: [{ path: "mcp-check.js", content: "export const check = 1;\n" }] });
  await assert.rejects(() => call("apply_file_changes", { proposalId: proposal.proposalId }), /approval/);
  await page.getByRole("button", { name: "Approve proposal" }).click();
  await call("apply_file_changes", { proposalId: proposal.proposalId });
  await assert.rejects(() => call("propose_file_changes", { revision: info.revision, changes: [{ path: "stale.js", content: "x" }] }), /conflict/);
  assert.match((await call("read_file", { path: "mcp-check.js" })).content, /check = 1/);
  await assert.rejects(() => call("read_file", { path: "../outside" }), /invalid|Protected/);
  await assert.rejects(() => call("build_project"), /Permission/);
  await page.getByRole("button", { name: "Disconnect" }).click();
  await assert.rejects(() => call("get_workspace_info"), /paired/);
  await assert.rejects(async () => {
    const result = await secondClient.callTool({ name: "get_workspace_info", arguments: {} });
    if (result.isError) throw new Error(result.content[0]?.text ?? "Second client request failed.");
  }, /paired/);
  await page.getByRole("button", { name: "Codex" }).click();
  await page.getByText("Connection settings", { exact: true }).click();
  await page.getByLabel("Loopback port").fill(port);
  await page.getByText("Use a pairing code instead", { exact: true }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill(await code());
  await page.getByRole("button", { name: "Review workspace access" }).click();
  await page.getByRole("combobox", { name: "Project permissions" }).click();
  await page.getByRole("option", { name: /Development/ }).click();
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  await client.close();
  client = new Client({ name: "runium-protocol-check", version: "1.0.0" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
  await client.callTool({ name: "get_workspace_info", arguments: {} });
  await grant("runium-protocol-check", "Development session");
  const build = await call("build_project");
  assert.equal(build.status, "complete");
  await call("run_preview");
  let inspected;
  for (let attempt = 0; attempt < 6; attempt++) {
    try { inspected = await call("inspect_preview", { selector: "body" }); if (inspected.tag === "body") break; } catch {}
    await sleep(1000);
  }
  assert.equal(inspected?.tag, "body");
  await call("discover_tests");
  const latest = await call("get_workspace_info");
  const testProposal = await call("propose_file_changes", { revision: latest.revision, changes: [
    { path: "mcp-check.test.js", content: "import { test, expect } from 'vitest'; test('sum', () => { expect(1 + 1).toBe(2); });" }
  ] });
  await call("apply_file_changes", { proposalId: testProposal.proposalId });
  const tests = await call("discover_tests");
  assert(tests.some(t => t.path === "mcp-check.test.js"));
  const results = await call("run_tests", { path: "mcp-check.test.js" });
  assert(Array.isArray(results) && results.length > 0 && results.every(r => r.passed));
  const exported = await call("export_files", { paths: ["mcp-check.js"] });
  assert.equal(exported.format, "zip");
  verifyExport(exported, "mcp-check.js", "export const check = 1;\n");
  const symbols = await call("query_symbol", { path: "mcp-check.js", offset: 13, kind: "symbols" });
  assert(symbols.locations?.some(item => item.name === "check"));
  const revision = (await call("get_workspace_info")).revision;
  const workflow = await call("propose_file_changes", { revision, changes: [{ path: "runium.workflows.json",
    content: JSON.stringify({ version: 1, workflows: { Validate: { steps: [{ type: "build" }, { type: "test", path: "mcp-check.test.js" }] } } }) }] });
  await call("apply_file_changes", { proposalId: workflow.proposalId });
  const run = await call("run_workflow", { name: "Validate" });
  let state = run;
  for (let i = 0; i < 60 && state.status === "running"; i++) { await sleep(1000); state = await call("get_workflow_status", { id: run.id }); }
  assert.equal(state.status, "passed");
  assert.equal(state.steps.length, 2);
  await call("run_preview");
  await call("get_preview_status");
  await call("stop_preview");
  if (process.env.RUNIUM_RUNTIME_CHECK === "1") {
    const state = await call("get_workspace_info");
    const py = await call("propose_file_changes", { revision: state.revision, changes: [{ path: "mcp-check.py", content: "print(6 * 7)\n" }] });
    await call("apply_file_changes", { proposalId: py.proposalId });
    const output = await call("run_python", { path: "mcp-check.py" });
    assert(JSON.stringify(output).includes("42"));
  }
  if (process.env.RUNIUM_CODEX_CHECK === "1") {
    const companionPath = path.resolve("mcp/companion.mjs");
    const config = 'mcp_servers.runium.args=' + JSON.stringify([companionPath, "stdio"]);
    const output = await new Promise((resolve, reject) => {
      const proc = spawn("codex", ["exec", "--skip-git-repo-check", "--sandbox", "read-only", "--json",
        "-c", 'mcp_servers.runium.command="node"', "-c", config,
        "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
        "-c", `mcp_servers.runium.env.RUNIUM_MCP_PORT="${port}"`,
        "-c", 'mcp_servers.runium.env.HOME=' + JSON.stringify(home),
        "Use only the Runium MCP tools to inspect the workspace, read a source file, propose and apply a new dogfood.js file exporting a sum function, build the project, run mcp-check.test.js, and create a checkpoint. Report the outcomes. Do not use shell tools."],
        { cwd: home, env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || path.join(os.homedir(), ".codex") }, stdio: ["ignore", "pipe", "pipe"] });
      let out = "", err = "";
      const timer = setTimeout(() => { proc.kill("SIGTERM"); reject(new Error("Codex check timed out.")); }, 180000);
      proc.stdout.on("data", chunk => out += chunk);
      proc.stderr.on("data", chunk => err += chunk);
      proc.on("error", reject);
      proc.on("close", code => { clearTimeout(timer); if (code !== 0) reject(new Error("Codex failed: " + err.slice(-1200))); else resolve(out); });
    });
    const used = output.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return {}; } })
      .filter(item => item.item?.type === "mcp_tool_call").map(item => item.item);
    console.log("Codex event types:", output.split("\n").filter(Boolean).map(line => { try { const e = JSON.parse(line); return [e.type, e.item?.type, e.item?.tool, e.item?.status, e.item?.type === "agent_message" ? String(e.item.text).slice(0, 800) : ""].filter(Boolean).join(" "); } catch { return "unparsed"; } }).join(" | "));
    assert(used.some(item => item.tool === "apply_file_changes" && item.status === "completed"), "Codex did not apply a change via MCP");
    console.log("Codex MCP calls:", used.map(item => item.tool + ":" + item.status).join(", "));
  }
  if (process.env.RUNIUM_CLAUDE_CHECK === "1") {
    const config = JSON.stringify({ mcpServers: { runium: { command: process.execPath,
      args: [path.resolve("mcp/companion.mjs"), "stdio"], env: { HOME: home, RUNIUM_MCP_PORT: port } } } });
    const output = await new Promise((resolve, reject) => {
      const proc = spawn("claude", ["-p", "--output-format", "stream-json", "--verbose", "--strict-mcp-config",
        "--mcp-config", config, "--tools", "", "--permission-mode", "dontAsk", "--allowedTools", "mcp__runium__*",
        "--", "Use only Runium MCP tools to inspect the workspace, read a source file, create and apply a new dogfood.js exporting a sum function, build, run mcp-check.test.js, and create a checkpoint. Report outcomes. Do not use shell tools."],
        { cwd: home, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
      let out = "", err = "";
      const timer = setTimeout(() => { proc.kill("SIGTERM"); reject(new Error("Claude check timed out.")); }, 180000);
      proc.stdout.on("data", chunk => out += chunk); proc.stderr.on("data", chunk => err += chunk);
      proc.on("error", reject);
      proc.on("close", code => { clearTimeout(timer); if (code !== 0) reject(new Error("Claude failed: " + (err || out).slice(-1000))); else resolve(out); });
    });
    const events = output.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return {}; } });
    const calls = events.flatMap(e => e.message?.content ?? []).filter(c => c.type === "tool_use" && c.name?.startsWith("mcp__runium__"));
    for (const tool of ["read_file", "apply_file_changes", "build_project", "run_tests", "create_checkpoint"]) {
      assert(calls.some(c => c.name === "mcp__runium__" + tool), "Claude did not invoke " + tool + " via MCP");
    }
    console.log("Claude MCP calls:", calls.map(c => c.name).join(", "));
  }
  // Exercise the real durable Git engine through the approved MCP mutation path.
  const closeConnections = page.getByRole("button", { name: "Close AI Connections" });
  if (await closeConnections.isVisible()) await closeConnections.click();
  const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await pro.isVisible() && await pro.getAttribute("aria-pressed") !== "true") await pro.click();
  const gitView = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true });
  if (await gitView.getAttribute("aria-pressed") !== "true") await gitView.click();
  const gitPanel = page.getByRole("region", { name: "Local Git" });
  await gitPanel.getByRole("button", { name: "Initialize local repository" }).click();
  await gitPanel.getByRole("button", { name: "Refresh working tree" }).waitFor();
  const approveGit = async operation => {
    const proposal = await call("propose_git_change", operation);
    const options = page.getByRole("button", { name: "Project Options" });
    await options.click();
    await page.getByRole("button", { name: "AI Connections" }).click();
    await page.getByRole("button", { name: /Workspace paired/ }).click();
    await page.getByRole("button", { name: "Approve proposal" }).click();
    await closeConnections.click();
    return call("apply_git_change", { proposalId: proposal.proposalId });
  };
  await approveGit({ operation: "stage", paths: ["mcp-check.js"] });
  const commit = await approveGit({ operation: "commit", paths: ["mcp-check.js"], message: "Verify MCP Git durability", name: "Runium test", email: "test@example.com" });
  assert((await call("get_git_history")).some(item => item.oid === commit.oid));
  await call("create_checkpoint");
  assert((await call("list_checkpoints")).length);
  await page.reload();
  const proAfterReload = page.getByRole("button", { name: "Pro Dev", exact: true });
  if (await proAfterReload.isVisible() && await proAfterReload.getAttribute("aria-pressed") !== "true") await proAfterReload.click();
  const gitAfterReload = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true });
  if (await gitAfterReload.getAttribute("aria-pressed") !== "true") await gitAfterReload.click();
  const restoredGit = page.getByRole("region", { name: "Local Git" });
  await restoredGit.getByLabel("More source control actions").click();
  const downloadPromise = page.waitForEvent("download");
  await restoredGit.getByRole("button", { name: "Export local Git archive" }).click();
  const archive = path.join(home, "git.zip"), exportedRepo = path.join(home, "exported-repo");
  await (await downloadPromise).saveAs(archive);
  execFileSync("unzip", ["-q", archive, "-d", exportedRepo]);
  const nativeGit = (...args) => execFileSync("git", ["-C", exportedRepo, ...args], { encoding: "utf8" }).trim();
  assert.equal(nativeGit("rev-parse", "HEAD"), commit.oid);
  assert.match(nativeGit("show", "HEAD:mcp-check.js"), /check = 1/);
  nativeGit("fsck", "--full");
  console.log("MCP browser pairing, discovery, read, approval, write, isolation, revocation, build and checkpoint verified.");
} finally {
  await client?.close(); await secondClient?.close(); await browser?.close();
  if (companion.exitCode === null && companion.signalCode === null) {
    const exited = new Promise(resolve => companion.once("exit", resolve));
    companion.kill("SIGTERM");
    await exited;
  }
  await rm(home, { recursive: true, force: true });
}
