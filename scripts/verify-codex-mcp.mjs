import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const origin = process.env.RUNIUM_TEST_ORIGIN || "http://127.0.0.1:5489";
const home = await mkdtemp(path.join(tmpdir(), "runium-codex-mcp-"));
const port = process.env.RUNIUM_MCP_PORT || "43149";
const review = true;
const model = process.env.RUNIUM_CODEX_MODEL || "gemma4:12b";
const env = { PATH: process.env.PATH, TMPDIR: tmpdir(), LANG: process.env.LANG,
  HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, ".codex"),
  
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
  await page.getByRole("button", { name: "Codex", exact: true }).click();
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
  await mkdir(env.CODEX_HOME);
  const prompt = "Use only Runium MCP get_workspace_info, create_file, apply_file_changes and list_files. First call get_workspace_info until it succeeds. Copy the exact revision into create_file for verification.txt with content exactly 'Codex MCP verification'. Copy the proposalId into apply_file_changes, retrying after two seconds if approval is pending. Finally list_files and confirm verification.txt.";
  child = spawn(process.env.RUNIUM_CODEX_BIN || "codex", ["exec", "--ignore-user-config", "--ignore-rules",
    "--skip-git-repo-check", "--json", "--oss", "--local-provider", "ollama", "--model", model, "--sandbox", "read-only",
    "-c", "mcp_servers.runium.command=" + JSON.stringify(process.execPath),
    "-c", "mcp_servers.runium.args=" + JSON.stringify([path.resolve("mcp/companion.mjs"), "stdio"]),
    "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
    "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(home),
    "-c", "mcp_servers.runium.env.RUNIUM_MCP_PORT=" + JSON.stringify(port), prompt],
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
        if ((await proposal.locator("pre").last().textContent())?.trim() !== "Codex MCP verification")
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
      try { const event = JSON.parse(line); const item = event.item;
        return item?.type === "mcp_tool_call" ? [{ type: event.type, name: item.tool, status: item.status }] : [];
      } catch { return []; }
    });
    console.error(JSON.stringify({ grants, approvals, trace }));
    throw Error("Codex verification timed out.");
  }
  const exit = await completion;
  const events = output.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return {}; } });
  const calls = events.filter(event => event.type === "item.completed").map(event => event.item)
    .filter(item => item?.type === "mcp_tool_call");
  const toolUses = calls.map(item => item.tool);
  const toolResults = calls.map(item => ({
    tool: item.tool, error: Boolean(item.error) || item.status === "failed" || Boolean(item.result?.isError),
    approvalPending: JSON.stringify(item.result || item.error || {}).includes("Approve this agent"),
    workspaceData: /"(?:projectId|revision|files|proposalId)"/.test(JSON.stringify(item.result || {}).replace(/\\"/g, '"')),
    verificationFile: JSON.stringify(item.result || {}).includes("verification.txt"),
  }));
  console.log(JSON.stringify({ client: "Codex", model, exit, grants, approvals, toolUses, toolResults,
    completed: events.some(event => event.type === "turn.completed") }));
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  const verified = ["get_workspace_info", "list_files"].every(tool =>
    toolResults.some(result => result.tool === tool && !result.error && !result.approvalPending && result.workspaceData));
  const changed = !review || (approvals > 0 &&
    ["create_file", "apply_file_changes", "list_files"].every(tool =>
      toolResults.some(result => result.tool === tool && !result.error && result.verificationFile)));
  if (exit || !events.some(event => event.type === "turn.completed") || !verified || !changed) process.exitCode = 1;
} finally {
  child?.kill("SIGTERM"); await browser?.close(); companion.kill();
  await rm(home, { recursive: true, force: true });
}
