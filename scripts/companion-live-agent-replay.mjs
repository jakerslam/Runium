import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
if (process.env.RUNIUM_LIVE_AGENT_REPLAY !== "1") throw Error("Set RUNIUM_LIVE_AGENT_REPLAY=1 to authorize real provider requests.");
const home = await mkdtemp(join(tmpdir(), "runium-live-agents-"));
const port = "43978";
const server = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env: { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port, RUNIUM_MCP_ORIGINS: "http://localhost:5174" }, stdio: ["ignore","ignore","pipe"] });
let browser, agents = [];
const delay = ms => new Promise(r => setTimeout(r, ms));
try {
  await new Promise((r, j) => { const t = setTimeout(() => j(Error("startup timeout")), 10000); server.stderr.on("data", x => { if (String(x).includes("listening")) { clearTimeout(t); r(); } }); });
  const info = JSON.parse(await readFile(join(home, ".runium-mcp/session.json"), "utf8"));
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto("http://localhost:5174");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByText("Advanced settings", { exact: true }).click();
  await page.getByLabel("Loopback port").fill(port);
  await page.getByLabel("Pairing code", { exact: true }).fill(info.code);
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  const config = 'mcp_servers.runium={command=' + JSON.stringify(process.execPath) + ',args=[' + JSON.stringify(resolve("mcp/companion.mjs")) + ',"stdio"],env={HOME=' + JSON.stringify(home) + ',USERPROFILE=' + JSON.stringify(home) + ',RUNIUM_MCP_PORT="' + port + '"}}';
  for (let i = 0; i < 3; i++) {
    const claudeConfig = JSON.stringify({ mcpServers: { runium: { command: process.execPath, args: [resolve("mcp/companion.mjs"), "stdio"], env: { HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port } } } });
    const proc = i < 2 ? spawn("codex", ["exec", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--sandbox", "read-only", "--skip-git-repo-check", "--json", "-c", config, "-C", home, "Call the Runium MCP get_workspace_info tool five times. If approval is pending, retry until each call succeeds. Report the number of successful calls. Do not use other tools."], { stdio: ["ignore","pipe","pipe"] }) :
      spawn("claude", ["-p", "--no-session-persistence", "--strict-mcp-config", "--mcp-config", claudeConfig, "--allowedTools", "mcp__runium__get_workspace_info", "--output-format", "stream-json", "--verbose", "Call the Runium MCP get_workspace_info tool five times. If approval is pending, retry until each call succeeds. Report the number of successful calls. Do not use other tools."], { cwd: home, stdio: ["ignore","pipe","pipe"] });
    const result = { proc, calls: 0, success: 0, code: null, types: [] };
    let buffer = "";
    proc.stdout.on("data", chunk => { buffer += chunk; let n; while ((n = buffer.indexOf("\n")) >= 0) { const line = buffer.slice(0,n); buffer = buffer.slice(n+1); try { const event = JSON.parse(line); if (!result.types.includes(event.type)) result.types.push(event.type); const item = event.item; if (item && !result.types.includes(item.type + ":" + (item.status ?? ""))) result.types.push(item.type + ":" + (item.status ?? "")); if (item?.type === "mcp_tool_call" && item.error) result.diagnostic = String(item.error.message ?? "").slice(0, 200);
      if (event.type === "result") result.diagnostic = JSON.stringify({ subtype: event.subtype, is_error: event.is_error, category: /auth|login|credential/i.test(event.result ?? "") ? "authentication" : /permission|denied/i.test(event.result ?? "") ? "permission" : "other" }); if (item?.type === "mcp_tool_call" && item.status === "completed") { result.calls++; if (!item.error && !item.result?.isError) result.success++; } } catch {} } });
    proc.stderr.on("data", chunk => { const text = String(chunk); if (/error|failed|invalid|permission|auth/i.test(text)) result.diagnostic = text.slice(0, 400).replaceAll(home, "<temp>"); });
    proc.on("exit", code => { result.code = code; });
    agents.push(result);
  }
  let approvals = 0;
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline && agents.some(a => a.code === null)) {
    const buttons = page.getByRole("button", { name: "Authorize agent", exact: true });
    while (await buttons.count()) { await buttons.first().click(); approvals++; await delay(200); }
    await delay(500);
  }
  await delay(1500);
  const completed = await page.locator("details").filter({ has: page.getByText("Recent activity", { exact: true }) }).allTextContents();
  const toolEvents = await page.getByText(/get_workspace_info/).allTextContents();
  console.log(JSON.stringify({ approvals, completed, toolEvents, agents: agents.map(({ calls, success, code, diagnostic, types }) => ({ calls, success, code, diagnostic, types })) }));
} finally {
  for (const a of agents) if (a.code === null) a.proc.kill();
  await browser?.close(); server.kill(); await delay(500); await rm(home, { recursive: true, force: true });
}
