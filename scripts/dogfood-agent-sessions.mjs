// Exercise independent grants through the rendered app and real stdio MCP clients.
import { chromium } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const home = await mkdtemp(path.join(os.tmpdir(), "runium-agent-grants-"));
const port = process.env.RUNIUM_AGENT_PORT || "43130";
const url = process.env.RUNIUM_AGENT_URL || "http://127.0.0.1:5214/";
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port, RUNIUM_MCP_ORIGINS: new URL(url).origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: ["ignore", "ignore", "pipe"] });
const browser = await chromium.launch();
const clients = [];
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Companion startup timed out")), 10000);
    companion.stderr.on("data", data => { if (String(data).includes("listening")) { clearTimeout(timer); resolve(); } });
    companion.once("exit", () => { clearTimeout(timer); reject(Error("Companion exited")); });
  });
  const pairing = execFileSync(process.execPath, ["mcp/companion.mjs", "pair"], { env, encoding: "utf8" }).match(/Pairing code: ([a-f0-9]{64})/)?.[1];
  assert.ok(pairing);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url);
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "AI Connections" });
  await dialog.getByRole("tab", { name: "External Agent" }).click();
  await dialog.getByText("Advanced settings").click();
  await dialog.getByLabel("Loopback port").fill(port);
  await dialog.getByLabel("Pairing code", { exact: true }).fill(pairing);
  await dialog.getByRole("combobox", { name: "Project permissions" }).click();
  await page.getByRole("option", { name: "Development session" }).click();
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await dialog.getByText("Workspace paired", { exact: true }).waitFor();

  for (const name of ["Codex session A", "Codex session B"]) {
    const client = new Client({ name, version: "1" });
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
    clients.push(client);
    const initial = await client.callTool({ name: "get_workspace_info", arguments: {} });
    assert.equal(initial.isError, true);
  }
  const card = name => dialog.locator("article").filter({ hasText: name });
  await card("Codex session A").getByRole("combobox").click();
  await page.getByRole("option", { name: "Review changes" }).click();
  await card("Codex session A").getByRole("button", { name: "Authorize agent" }).click();
  await card("Codex session B").getByRole("combobox").click();
  await page.getByRole("option", { name: "Workspace editing" }).click();
  await card("Codex session B").getByRole("button", { name: "Authorize agent" }).click();
  await card("Codex session B").getByRole("button", { name: "Revoke access" }).waitFor();
  await mkdir("docs/github-agent-integrations/evidence", { recursive: true });
  await page.screenshot({ path: "docs/github-agent-integrations/evidence/independent-agent-connections.png" });
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await card("Codex session B").getByRole("button", { name: "Revoke access" }).scrollIntoViewIfNeeded();
    const bounds = await dialog.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, "Dialog overflows at " + width);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Page overflows at " + width);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  const call = async (index, name, args = {}) => {
    const result = await clients[index].callTool({ name, arguments: args });
    if (result.isError) throw Error(result.content[0].text);
    return JSON.parse(result.content[0].text);
  };
  const [a, b] = await Promise.all([call(0, "get_workspace_info"), call(1, "get_workspace_info")]);
  assert.equal(a.revision, b.revision);
  await assert.rejects(call(0, "build_project"), /Permission denied/);
  const changes = [{ path: "agent-session-check.js", content: "export const value = 1;" }];
  const first = await call(0, "propose_file_changes", { revision: a.revision, changes });
  const second = await call(1, "propose_file_changes", { revision: b.revision, changes: [{ ...changes[0], content: "export const value = 2;" }] });
  await dialog.getByText("Approve changes · Codex session A").waitFor();
  await dialog.getByRole("button", { name: "Approve proposal" }).click();
  await call(1, "apply_file_changes", { proposalId: second.proposalId });
  await assert.rejects(call(0, "apply_file_changes", { proposalId: first.proposalId }), /Revision conflict/);
  const latest = await call(1, "get_workspace_info");
  const stale = await call(1, "propose_file_changes", { revision: latest.revision,
    changes: [{ path: "human-conflict.js", content: "export const agent = true;" }] });
  await dialog.getByRole("button", { name: "Done" }).click();
  const advanced = page.getByRole("button", { name: "Advanced Dev", exact: true });
  if (await advanced.getAttribute("aria-pressed") !== "true") await advanced.click();
  await page.getByRole("button", { name: "Files", exact: true }).click();
  const humanEditor = page.getByRole("textbox", { name: "Code editor index.html" });
  await humanEditor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>Human revision</h1>");
  await assert.rejects(call(1, "apply_file_changes", { proposalId: stale.proposalId }), /Revision conflict/);
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await card("Codex session A").getByRole("button", { name: "Revoke access" }).click();
  await assert.rejects(call(0, "list_files"), /revoked|expired/i);
  await call(1, "list_files");
  for (const [label, mode] of [["Review changes", "review"], ["Workspace editing", "edit"]]) {
    await card("Codex session B").getByRole("combobox").click();
    await page.getByRole("option", { name: label }).click();
    await card("Codex session B").getByRole("button", { name: "Update permission" }).click();
    await card("Codex session B").getByText(label, { exact: false }).first().waitFor();
  }
  await call(1, "list_files");
  if (process.argv.includes("--real-codex")) {
    const processes = [];
    const launch = suffix => {
      const args = ["exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--sandbox", "read-only", "--json",
        "-c", 'mcp_servers.runium.command="node"',
        "-c", "mcp_servers.runium.args=" + JSON.stringify([path.resolve("mcp/companion.mjs"), "stdio"]),
        "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
        "-c", "mcp_servers.runium.env.RUNIUM_MCP_PORT=" + JSON.stringify(port),
        "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(home),
        "Use only Runium MCP tools. Your task is to create codex-" + suffix + ".js with an exported constant identifying session " + suffix +
          ". First inspect the project with get_workspace_info and get_project_structure. Then call get_workspace_info for the latest revision, " +
          "propose_file_changes using that revision, and apply_file_changes using the returned proposalId. " +
          "Another agent may edit concurrently. If any tool reports a revision conflict, fetch the latest revision and make a fresh proposal, " +
          "then apply it. Retry up to five times until applied. Read the resulting file to verify. " +
          "If permission is pending, retry get_workspace_info after a few seconds. Do not use shell or other tools."];
      const child = spawn("codex", args, { cwd: home, env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || path.join(os.homedir(), ".codex") }, stdio: ["ignore", "pipe", "pipe"] });
      const events = [];
      let buffer = "", stderr = "", finalMessage = "";
      child.stdout.on("data", chunk => {
        buffer += chunk;
        const lines = buffer.split("\n"); buffer = lines.pop();
        for (const line of lines) try { const item = JSON.parse(line).item; if (item?.type === "mcp_tool_call" && item.status === "completed") events.push({ tool: item.tool, error: !!item.error }); if (item?.type === "agent_message") finalMessage = String(item.text).slice(-1000); } catch {}
      });
      child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-2000); });
      const done = new Promise((resolve, reject) => { child.once("error", reject); child.once("close", code => resolve({ code, events, authError: /401|expired|unauthorized/i.test(stderr), ...(events.some(e => e.tool === "apply_file_changes" && !e.error) ? {} : { diagnostic: finalMessage }) })); });
      const timer = setTimeout(() => child.kill("SIGTERM"), 180000);
      done.finally(() => clearTimeout(timer)).catch(() => {});
      processes.push({ child, done });
    };
    try {
      launch("a"); launch("b");
      for (let i = 0; i < 2; i++) {
        const waiting = dialog.getByRole("button", { name: "Authorize agent" }).first();
        await waiting.waitFor({ timeout: 60000 });
        const article = dialog.locator("article").filter({ has: page.getByRole("button", { name: "Authorize agent" }) }).first();
        const identity = await article.locator("strong").first().textContent();
        const selected = dialog.locator("article").filter({ hasText: identity });
        await selected.getByRole("combobox").click();
        await page.getByRole("option", { name: "Workspace editing" }).click();
        await selected.getByRole("button", { name: "Authorize agent" }).click();
        await selected.getByRole("button", { name: "Revoke access" }).waitFor({ timeout: 15000 });
      }
      const results = await Promise.all(processes.map(p => p.done));
      console.log(JSON.stringify({ realCodex: results }));
      assert.ok(results.every(r => r.code === 0 && r.events.some(e => e.tool === "apply_file_changes" && !e.error)), "Both Codex sessions must apply their own changes");
      const files = await call(1, "list_files");
      for (const suffix of ["a", "b"]) assert.ok(files.files.includes("codex-" + suffix + ".js"));
      await mkdir("docs/github-agent-integrations/evidence", { recursive: true });
      await writeFile("docs/github-agent-integrations/evidence/codex-sessions.json", JSON.stringify({
        verification: "Two concurrent Codex CLI sessions in an isolated browser project",
        independentPermissions: true, staleRevisionRejected: true, humanRevisionPreserved: true,
        independentRevocation: true, sessions: results
      }, null, 2) + "\n");
    } finally {
      for (const p of processes) if (p.child.exitCode === null) p.child.kill("SIGTERM");
      await Promise.allSettled(processes.map(p => p.done));
    }
  }
  console.log(JSON.stringify({ clients: 2, independentPermissions: true, staleRevisionRejected: true, humanRevisionPreserved: true, independentRevocation: true }));
  await dialog.getByRole("button", { name: "Disconnect", exact: true }).click();
} finally {
  await Promise.allSettled(clients.map(client => client.close()));
  await browser.close();
  companion.kill();
  await new Promise(resolve => companion.exitCode !== null ? resolve() : companion.once("exit", resolve));
  await rm(home, { recursive: true, force: true });
}
