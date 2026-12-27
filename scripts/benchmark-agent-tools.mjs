import { chromium } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { files, cases } from "../benchmarks/daily-driver/agent-cases.mjs";

// Requires an authenticated Codex CLI, a running Runium dev server and explicit model IDs.
// A fresh browser context and temporary filesystem are used for every trial.
const large = process.env.RUNIUM_BENCH_LARGE_MODEL;
const small = process.env.RUNIUM_BENCH_SMALL_MODEL;
if (!large || !small) {
  console.error("Set RUNIUM_BENCH_LARGE_MODEL and RUNIUM_BENCH_SMALL_MODEL. No model calls were made.");
  process.exit(1);
}
const origin = new URL(process.env.RUNIUM_BENCH_URL || "http://127.0.0.1:5189").origin;
const selected = process.env.RUNIUM_BENCH_CASES?.split(",") ?? cases.map(c => c.id);
if (selected.some(id => !cases.some(c => c.id === id))) throw Error("Unknown case ID.");
const trials = Number(process.env.RUNIUM_BENCH_TRIALS || 1);
if (!Number.isInteger(trials) || trials < 1 || trials > 20) throw Error("Trials must be 1–20.");
const home = await mkdtemp(path.join(tmpdir(), "runium-agent-bench-"));
if (process.env.RUNIUM_BENCH_LOCAL_OLLAMA === "1") await mkdir(path.join(home, ".codex"));
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: process.env.RUNIUM_BENCH_PORT || "43131", RUNIUM_MCP_ORIGINS: origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
const browser = await chromium.launch();
const records = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function invoke(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw Error(result.content[0]?.text || name + " failed");
  return JSON.parse(result.content[0].text);
}
async function authorizeAgents(page, required = false) {
  const open = page.getByRole("button", { name: "Project Options" });
  const close = page.getByRole("button", { name: "Close AI Connections" });
  if (!await close.isVisible()) {
    await open.click();
    await page.getByRole("button", { name: "AI Connections" }).click();
    await page.getByRole("button", { name: /Workspace paired/ }).click();
  }
  if (required) await page.getByRole("button", { name: "Authorize agent", exact: true }).waitFor();
  const pending = page.locator("article").filter({ has: page.getByRole("button", { name: "Authorize agent", exact: true }) });
  while (await pending.count()) {
    const card = pending.first();
    await card.getByRole("combobox").click();
    await page.getByRole("option", { name: "Development session" }).click();
    await card.getByRole("button", { name: "Authorize agent", exact: true }).click();
    await card.getByRole("button", { name: "Authorize agent", exact: true }).waitFor({ state: "hidden" });
  }
  await close.click();
}
async function runAgent(model, structured, cwd, prompt, page) {
  const args = ["exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--json", "--model", model,
    "--sandbox", structured ? "read-only" : "workspace-write"];
  if (process.env.RUNIUM_BENCH_LOCAL_OLLAMA === "1") args.push("--oss", "--local-provider", "ollama");
  if (structured) args.push("-c", 'mcp_servers.runium.command=' + JSON.stringify(process.execPath),
    "-c", "mcp_servers.runium.args=" + JSON.stringify([path.resolve("mcp/companion.mjs"), "stdio"]),
    "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
    "-c", "mcp_servers.runium.env.RUNIUM_MCP_PORT=" + JSON.stringify(env.RUNIUM_MCP_PORT),
    "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(home));
  args.push((structured ? "Use only Runium MCP tools for inspection and changes. Do not use shell or filesystem tools. " :
    "Use basic file and terminal operations only. ") + prompt);
  const started = performance.now();
  const proc = spawn(process.env.RUNIUM_CODEX_BIN || "codex", args, {
    cwd, env: { ...env, CODEX_HOME: process.env.RUNIUM_BENCH_LOCAL_OLLAMA === "1" ? path.join(home, ".codex") : process.env.CODEX_HOME || path.join(process.env.HOME, ".codex") },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let pending = "", stderr = "", message = "", usage = null, calls = 0, forbidden = 0, failures = 0, timedOut = false;
  proc.stdout.on("data", chunk => {
    pending += chunk;
    const lines = pending.split("\n"); pending = lines.pop();
    for (const line of lines) {
      let event; try { event = JSON.parse(line); } catch { continue; }
      if (event.type === "turn.completed") usage = event.usage;
      const item = event.item;
      if (!item || event.type !== "item.completed") continue;
      if (item.type === "agent_message") message += item.text + "\n";
      if (["mcp_tool_call", "command_execution", "file_change"].includes(item.type)) {
        calls++;
        if (structured ? item.type !== "mcp_tool_call" : item.type === "mcp_tool_call") forbidden++;
        if (item.error || item.exit_code > 0) failures++;
      }
    }
  });
  proc.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-1500); });
  let polling = true;
  const approvals = (async () => {
    while (polling) {
      if (structured) await authorizeAgents(page).catch(() => {});
      await sleep(3000);
    }
  })();
  const timer = setTimeout(() => { timedOut = true; proc.kill("SIGTERM"); }, Number(process.env.RUNIUM_BENCH_TIMEOUT_MS || 600000));
  const exit = await new Promise((resolve, reject) => { proc.on("error", reject); proc.on("close", resolve); }).finally(() => { clearTimeout(timer); polling = false; });
  await approvals;
  return { exit, timedOut, calls, forbidden, failures, usage, message, elapsedMs: Math.round(performance.now() - started),
    error: exit === 0 ? undefined : stderr };
}
async function writeSnapshot(dir, snapshot) {
  for (const [name, content] of Object.entries(snapshot)) {
    const target = path.join(dir, name);
    if (!target.startsWith(dir + path.sep)) throw Error("Invalid snapshot path.");
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
}
try {
  let code;
  for (let i = 0; i < 100; i++) {
    try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; if (code) break; } catch {}
    await sleep(100);
  }
  if (!code) throw Error("Runium companion did not start.");
  for (let trial = 1; trial <= trials; trial++) for (const id of selected) {
    const task = cases.find(c => c.id === id);
    // Alternate order by trial to reduce warm-up bias.
    const enabled = (process.env.RUNIUM_BENCH_CONFIGS || "A,B,C,D").split(",");
    const configurations = [["A", large, false], ["B", large, true], ["C", small, false], ["D", small, true]].filter(([id]) => enabled.includes(id));
    if (!configurations.length) throw Error("No valid configurations selected.");
    if (trial % 2 === 0) configurations.reverse();
    let reference;
    for (const [configuration, model, structured] of configurations) {
      const context = await browser.newContext();
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      let client;
      const cwd = await mkdtemp(path.join(home, "trial-"));
      try {
        const pairing = execFileSync(process.execPath, ["mcp/companion.mjs", "pair"], { env, encoding: "utf8" });
        const trialCode = pairing.match(/Pairing code: ([a-f0-9]{64})/)?.[1];
        if (!trialCode) throw Error("Could not obtain a fresh pairing code.");
        await page.goto(origin + "/workspace");
        await page.getByRole("button", { name: "Project Options" }).click();
        await page.getByRole("button", { name: "AI Connections" }).click();
        await page.getByRole("button", { name: /External coding agents/ }).click();
        await page.getByRole("button", { name: "Codex", exact: true }).click();
        await page.getByText("Connection settings", { exact: true }).click();
        await page.getByLabel("Loopback port").fill(env.RUNIUM_MCP_PORT);
        await page.getByText("Use a pairing code instead", { exact: true }).click();
        await page.getByLabel("Pairing code", { exact: true }).fill(trialCode);
        await page.getByRole("button", { name: "Review workspace access" }).click();
        await page.getByLabel("Project permissions").click();
        await page.getByRole("option", { name: "Development session" }).click();
        await page.getByRole("button", { name: "Authorize workspace" }).click();
        await page.getByText("Workspace paired", { exact: true }).waitFor();
        await page.getByRole("button", { name: "Close AI Connections" }).click();
        client = new Client({ name: "benchmark-setup", version: "1" });
        await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.resolve("mcp/companion.mjs"), "stdio"], env }));
        // The companion registers the client on its first tool call. Grant its
        // project-scoped permission in the visible Runium dialog.
        await invoke(client, "get_workspace_info").catch(error => {
          if (!String(error).includes("Approve this agent")) throw error;
        });
        await authorizeAgents(page, true);
        const info = await invoke(client, "get_workspace_info");
        const proposal = await invoke(client, "propose_file_changes", { revision: info.revision, changes: Object.entries(files).map(([path, content]) => ({ path, content })) });
        await invoke(client, "apply_file_changes", { proposalId: proposal.proposalId });
        const listing = await invoke(client, "list_files");
        const snapshot = {};
        for (const name of listing.files) snapshot[name] = (await invoke(client, "read_file", { path: name })).content;
        const canonical = JSON.stringify(Object.entries(snapshot).sort(([a], [b]) => a.localeCompare(b)));
        if (reference && reference !== canonical) throw Error("Starting source differs between configurations.");
        reference = canonical;
        if (!structured) await writeSnapshot(cwd, snapshot);
        if (process.env.RUNIUM_BENCH_SETUP_ONLY === "1") {
          records.push({ trial, task: id, configuration, setup: "passed", modelCalls: 0 });
          await mkdir("benchmarks/daily-driver/results", { recursive: true });
          await writeFile(process.env.RUNIUM_BENCH_RESULT_FILE || "benchmarks/daily-driver/results/setup-smoke.json", JSON.stringify({ scope: "UI pairing and fixture setup only. No model calls.", records }, null, 2));
          continue;
        }
        const result = await runAgent(model, structured, cwd, task.prompt, page);
        if (structured) {
          const after = await invoke(client, "list_files");
          const output = {};
          for (const name of after.files) output[name] = (await invoke(client, "read_file", { path: name })).content;
          await writeSnapshot(cwd, output);
        }
        let correctness;
        if (task.check) {
          try {
            execFileSync(process.execPath, ["--permission", "--allow-fs-read=" + cwd, "--input-type=module", "-e", task.check],
              { cwd, timeout: 15000, stdio: "pipe" });
            correctness = true;
          } catch { correctness = false; }
        } else correctness = task.answer.every(p => result.message.includes(p));
        records.push({ trial, task: id, configuration, model, correctness,
          correctnessMethod: task.check ? "independent behavior assertion" : "source path presence in answer; manual review required",
          humanInterventions: 0, apiCost: null, ...result });
        console.log(JSON.stringify({ trial, task: id, configuration, correctness, calls: result.calls, elapsedMs: result.elapsedMs }));
      } catch (error) {
        records.push({ trial, task: id, configuration, model, setupError: String(error) });
      } finally {
        await client?.close().catch(() => {});
        try {
          await page.getByRole("button", { name: "Project Options" }).click();
          await page.getByRole("button", { name: "AI Connections" }).click();
          await page.getByRole("button", { name: /Workspace paired/ }).click();
          await page.getByRole("button", { name: "Disconnect", exact: true }).click();
        } catch { /* The trial may have failed before pairing. */ }
        await context.close();
        await rm(cwd, { recursive: true, force: true });
      }
      await mkdir("benchmarks/daily-driver/results", { recursive: true });
      await writeFile(process.env.RUNIUM_BENCH_RESULT_FILE || (process.env.RUNIUM_BENCH_SETUP_ONLY === "1" ? "benchmarks/daily-driver/results/setup-smoke.json" : "benchmarks/daily-driver/results/agent-tools.json"), JSON.stringify({
        scope: "Codex CLI, basic shell versus Runium MCP. Usage as reported by CLI. Cost unavailable without provider billing. Path-presence checks require review.",
        origin, trials, records,
      }, null, 2));
    }
  }
} finally {
  await browser.close();
  companion.kill();
  await rm(home, { recursive: true, force: true });
}
if (records.some(record => record.setupError)) process.exitCode = 1;
