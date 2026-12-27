import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const origin = process.env.RUNIUM_TEST_ORIGIN || "http://127.0.0.1:5489";
const home = await mkdtemp(path.join(tmpdir(), "runium-claude-mcp-"));
const port = process.env.RUNIUM_MCP_PORT || "43149";
const review = process.env.RUNIUM_CLAUDE_REVIEW === "1";
const model = process.env.RUNIUM_CLAUDE_MODEL || "qwen3.5:4b";
const env = { PATH: process.env.PATH, TMPDIR: tmpdir(), LANG: process.env.LANG,
  HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: path.join(home, "claude"),
  ANTHROPIC_BASE_URL: "http://127.0.0.1:11434", ANTHROPIC_AUTH_TOKEN: "ollama",
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", DISABLE_TELEMETRY: "1",
  RUNIUM_MCP_PORT: port, RUNIUM_MCP_ORIGINS: origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, child;
try {
  let code;
  for (let i = 0; i < 100; i++) {
    try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; } catch {}
    if (code) break;
    await sleep(100);
  }
  if (!code) throw Error("Companion did not start.");
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(origin + "/workspace");
  const options = page.getByRole("button", { name: "Project Options" });
  await options.click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("button", { name: /External coding agents/ }).click();
  await page.getByRole("button", { name: "Claude Code", exact: true }).click();
  await page.getByText("Connection settings", { exact: true }).click();
  await page.getByLabel("Loopback port").fill(port);
  await page.getByText("Use a pairing code instead", { exact: true }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Review workspace access" }).click();
  await page.getByLabel("Project permissions").click();
  await page.getByRole("option", { name: review ? "Review changes" : "Read only" }).click();
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const config = JSON.stringify({ mcpServers: { runium: { command: process.execPath,
    args: [path.resolve("mcp/companion.mjs"), "stdio"],
    env: { HOME: home, RUNIUM_MCP_PORT: port } } } });
  child = spawn(process.env.RUNIUM_CLAUDE_BIN || "claude", ["-p", "--model", model,
    "--setting-sources", "", "--strict-mcp-config", "--mcp-config", config, "--tools", "",
    "--allowedTools", "mcp__runium__get_workspace_info", "mcp__runium__list_files",
    ...(review ? ["mcp__runium__create_file", "mcp__runium__apply_file_changes"] : []),
    "--no-session-persistence", "--output-format", "stream-json", "--verbose",
    review
      ? "Use only get_workspace_info, create_file, apply_file_changes and list_files. First call get_workspace_info repeatedly until it succeeds. Copy the exact 64-character revision from the successful response into create_file. Never invent a revision. Create verification.txt with content exactly 'Claude MCP verification'. Copy the proposalId from the successful create_file response into apply_file_changes. If approval is pending retry apply_file_changes with that same ID after two seconds. Finally call list_files to confirm verification.txt."
      : "Use Runium MCP get_workspace_info and list_files. If approval is pending, retry after two seconds up to five times. Report the project name and file paths only after successful tool responses."],
    { cwd: home, env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "", stderr = "", done = false;
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-1500); });
  const completion = new Promise((resolve, reject) => {
    child.once("error", reject); child.once("close", code => { done = true; resolve(code); });
  });
  let grants = 0, approvals = 0;
  for (let i = 0; i < (review ? 360 : 180) && !done; i++) {
    const close = page.getByRole("button", { name: "Close AI Connections" });
    if (!await close.isVisible()) {
      await options.click();
      await page.getByRole("button", { name: "AI Connections" }).click();
      await page.getByRole("button", { name: /Workspace paired/ }).click();
    }
    const pending = page.getByRole("button", { name: "Authorize agent", exact: true });
    while (await pending.count()) {
      try {
        if (review) {
          const card = page.locator("article").filter({ has: pending }).first();
          await card.getByRole("combobox").click({ timeout: 1500 });
          await page.getByRole("option", { name: "Review changes" }).click({ timeout: 1500 });
        }
        await pending.first().click({ timeout: 1500 }); grants++;
      }
      catch { break; }
    }
    if (review) {
      const proposal = page.locator(".rn-ai-proposal");
      if (await proposal.count()) {
        if (await proposal.count() !== 1 || (await proposal.locator("p").first().textContent())?.trim() !== "verification.txt")
          throw Error("Unexpected proposal; refusing approval.");
        await proposal.getByText("Proposed content · verification.txt", { exact: true }).click();
        if ((await proposal.locator("pre").last().textContent())?.trim() !== "Claude MCP verification")
          throw Error("Unexpected proposed content; refusing approval.");
        await proposal.getByRole("button", { name: "Approve proposal" }).click();
        approvals++;
      }
    }
    await sleep(1000);
  }
  if (!done) {
    child.kill("SIGTERM");
    const trace = output.split("\n").filter(Boolean).flatMap(line => {
      try { return (JSON.parse(line).message?.content ?? []).map(item => ({ type: item.type, name: item.name,
        error: item.is_error ? JSON.stringify(item.content).slice(0, 200) : undefined })); } catch { return []; }
    });
    console.error(JSON.stringify({ grants, approvals, trace }));
    throw Error("Claude verification timed out.");
  }
  const exit = await completion;
  const events = output.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return {}; } });
  const uses = events.flatMap(event => event.message?.content ?? []).filter(item => item.type === "tool_use");
  const toolUses = uses.map(item => item.name);
  const toolResults = events.flatMap(event => event.message?.content ?? []).filter(item => item.type === "tool_result")
    .map(item => ({ tool: uses.find(use => use.id === item.tool_use_id)?.name, error: Boolean(item.is_error), approvalPending: JSON.stringify(item.content).includes("Approve this agent"),
      workspaceData: /"(?:projectId|revision|files|proposalId)"/.test(JSON.stringify(item.content).replace(/\\"/g, '"')),
      verificationFile: JSON.stringify(item.content).includes("verification.txt") }));
  console.log(JSON.stringify({ client: "Claude Code", model, exit, grants, approvals, toolUses, toolResults,
    completed: events.some(event => event.type === "result" && !event.is_error) }));
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  const verified = ["mcp__runium__get_workspace_info", "mcp__runium__list_files"].every(tool =>
    toolResults.some(result => result.tool === tool && !result.error && !result.approvalPending && result.workspaceData));
  const changed = !review || (approvals > 0 &&
    ["mcp__runium__create_file", "mcp__runium__apply_file_changes", "mcp__runium__list_files"].every(tool =>
      toolResults.some(result => result.tool === tool && !result.error && result.verificationFile)));
  if (exit || !verified || !changed) process.exitCode = 1;
} finally {
  child?.kill("SIGTERM"); await browser?.close(); companion.kill();
  await rm(home, { recursive: true, force: true });
}
