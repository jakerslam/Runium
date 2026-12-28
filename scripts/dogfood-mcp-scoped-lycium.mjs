// Import a disposable, revision pinned Lycium scope and exercise the real MCP client.
import { chromium, expect } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const origin = process.env.RUNIUM_DOGFOOD_URL || "http://127.0.0.1:5399/";
const port = process.env.RUNIUM_MCP_PORT || "43231";
const home = await mkdtemp(path.join(os.tmpdir(), "runium-lycium-"));
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port, RUNIUM_MCP_ORIGINS: new URL(origin).origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
const browser = await chromium.launch();
const started = performance.now(), calls = [];
let client;
try {
  let code;
  for (let i = 0; i < 100 && !code; i++) {
    try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; } catch {}
    if (!code) await new Promise(resolve => setTimeout(resolve, 100));
  }
  if (!code) throw new Error("Companion did not start.");
  const page = await browser.newPage();
  await page.goto(origin + "#/home/overview");
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  await page.getByRole("button", { name: /GitHub repository/ }).click();
  if (process.env.RUNIUM_DOGFOOD_GH_AUTH === "1") {
    const token = execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim();
    await page.getByText("Connect GitHub", { exact: true }).click();
    await page.getByLabel("GitHub token", { exact: true }).fill(token);
    await page.getByRole("button", { name: "Verify and connect" }).click();
    await page.getByText(/Connected as /).waitFor();
  }
  await page.getByLabel("Repository URL").fill("https://github.com/protheuslabs/Lycium/tree/997cea4d8b999366302b3e746a5a652cad39d159");
  await page.getByText("Advanced import options").click();
  await page.getByLabel("Repository paths to import (optional)").fill([
    "apps/lycium-web/src/components/Utilities/ScientificCalculator.tsx",
    "apps/lycium-web/src/components/Utilities/calculatorInputPrecision.test.ts",
    "apps/lycium-web/src/components/Utilities/AcademicUtilityModel.ts",
    "apps/lycium-web/src/components/Utilities/FinanceUtilityModel.ts",
    "apps/lycium-web/src/components/Utilities/mathUtilityModel.ts",
  ].join("\n"));
  await page.getByRole("button", { name: "Import repository", exact: true }).click();
  await expect(page).toHaveURL(/#\/studio\//, { timeout: 120000 });
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("button", { name: /External coding agents/ }).click();
  await page.getByRole("button", { name: "Codex" }).click();
  await page.getByText("Connection settings", { exact: true }).click();
  await page.getByLabel("Loopback port").fill(port);
  await page.getByText("Use a pairing code instead", { exact: true }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Review workspace access" }).click();
  await page.getByRole("combobox", { name: "Project permissions" }).click();
  await page.getByRole("option", { name: /Development/ }).click();
  await page.getByRole("button", { name: "Authorize workspace" }).click();
  await page.getByText("Workspace paired", { exact: true }).waitFor();
  client = new Client({ name: "lycium-dogfood", version: "1" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
  await client.callTool({ name: "get_workspace_info", arguments: {} });
  const agent = page.locator("article").filter({ hasText: "lycium-dogfood" });
  await agent.getByRole("combobox").click();
  await page.getByRole("option", { name: /Development/ }).click();
  await agent.getByRole("button", { name: "Authorize agent" }).click();
  await agent.getByRole("button", { name: "Revoke access" }).waitFor();
  const call = async (name, args = {}) => {
    const start = performance.now();
    const response = await client.callTool({ name, arguments: args });
    calls.push({ name, ms: Math.round(performance.now() - start), bytes: Buffer.byteLength(response.content[0].text), error: !!response.isError });
    if (response.isError) throw new Error(response.content[0].text);
    return JSON.parse(response.content[0].text);
  };
  const info = await call("get_workspace_info");
  const root = "apps/lycium-web/src/components/Utilities/";
  const source = await call("read_file", { path: root + "ScientificCalculator.tsx", startLine: 1, endLine: 60 });
  const tests = await call("read_file", { path: root + "calculatorInputPrecision.test.ts", startLine: 1, endLine: 100 });
  const runtime = await call("get_runtime_capabilities");
  const discovered = await call("discover_tests");
  const result = await call("run_tests", { path: root + "calculatorInputPrecision.test.ts" });
  let agentResult;
  if (process.env.RUNIUM_DOGFOOD_AGENT === "1") {
    const args = ["exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--sandbox", "read-only", "--json",
      "--oss", "--local-provider", "ollama", "--model", process.env.RUNIUM_DOGFOOD_MODEL || "qwen3.5:4b",
      "-c", 'approval_policy="never"',
      "-c", "features.shell_tool=false",
      "-c", 'mcp_servers.runium.command="node"', "-c", "mcp_servers.runium.args=" + JSON.stringify([path.resolve("mcp/companion.mjs"), "stdio"]),
      "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
      "-c", "mcp_servers.runium.env.RUNIUM_MCP_PORT=" + JSON.stringify(port),
      "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(home),
      "Use only Runium MCP. Inspect mathUtilityModel.ts and calculatorInputPrecision.test.ts under " + root +
      ". Add a focused regression test for fraction division with negative operands and division by zero in a new fractionDivision.test.ts in the same directory. Run it through MCP, report results. Do not use shell or filesystem tools."];
    const codexHome = path.join(home, ".codex");
    await mkdir(codexHome);
    const child = spawn(process.env.RUNIUM_CODEX_BIN || "codex", args, { cwd: home, env: { PATH: process.env.PATH, LANG: process.env.LANG, HOME: home, USERPROFILE: home, CODEX_HOME: codexHome }, stdio: ["ignore", "pipe", "pipe"] });
    let buffer = "", stderr = "", forbidden = 0, toolCalls = 0, messages = [], events = [], usage;
    child.stdout.on("data", chunk => {
      buffer += chunk;
      const lines = buffer.split("\n"); buffer = lines.pop();
      for (const line of lines) try {
        const event = JSON.parse(line), item = event.item;
        if (event.type === "turn.completed") usage = event.usage;
        if (item?.type === "mcp_tool_call" && item.status !== "in_progress") { toolCalls++; events.push({ tool: item.tool, status: item.status, error: !!item.error }); }
        if (["command_execution", "file_change"].includes(item?.type) && item.status !== "in_progress") forbidden++;
        if (item?.type === "agent_message") messages.push(item.text);
      } catch {}
    });
    child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-1500); });
    const timer = setTimeout(() => child.kill("SIGTERM"), 300000);
    let finished = false;
    child.once("close", () => { finished = true; });
    const authorization = (async () => {
      while (!finished) {
        const authorize = page.getByRole("button", { name: "Authorize agent" }).first();
        if (await authorize.isVisible()) {
          const card = page.locator("article").filter({ has: authorize });
          await card.getByRole("combobox").click();
          await page.getByRole("option", { name: /Development/ }).click();
          await authorize.click();
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    })().catch(() => {});
    const exit = await new Promise(resolve => child.on("close", resolve));
    await authorization;
    clearTimeout(timer);
    agentResult = { exit, toolCalls, forbidden, events, usage, messages, ...(exit ? { error: stderr } : {}) };
  }
  const assignmentPath = root + "fractionDivision.test.ts";
  const listing = await call("list_files");
  let scriptedFallback = false;
  if (!listing.files.includes(assignmentPath)) {
    const revision = (await call("get_workspace_info")).revision;
    const content = `import { describe, expect, it } from "vitest";
import { fractionOperation } from "./mathUtilityModel";

describe("fraction division", () => {
  it("normalizes signs when dividing fractions", () => {
    expect(fractionOperation("-1/2", "-3/4", "÷")).toEqual({ numerator: 2n, denominator: 3n });
    expect(fractionOperation("-2/3", "1/2", "÷")).toEqual({ numerator: -4n, denominator: 3n });
  });
  it("rejects division by zero", () => {
    expect(() => fractionOperation("1/2", "0", "÷")).toThrow("Cannot divide by zero.");
  });
});
`;
    const proposal = await call("create_file", { revision, path: assignmentPath, content });
    await call("apply_file_changes", { proposalId: proposal.proposalId });
    scriptedFallback = true;
  }
  const assignmentTests = await call("run_tests", { path: assignmentPath });
  const exported = await call("export_files", { paths: [assignmentPath] });
  const report = { sourceScope: info.sourceScope, sourceLines: source.totalLines, testLines: tests.totalLines,
    runtime: runtime.runtime, discovered, testResult: result, assignment: { scriptedFallback, tests: assignmentTests, exportFormat: exported.format },
    agentResult, calls, elapsedMs: Math.round(performance.now() - started) };
  console.log(JSON.stringify(report, null, 2));
  if (process.env.RUNIUM_DOGFOOD_REPORT) await writeFile(process.env.RUNIUM_DOGFOOD_REPORT, JSON.stringify(report, null, 2));
  expect(result.length).toBeGreaterThan(0);
  expect(result.every(test => test.passed)).toBe(true);
  expect(assignmentTests.length).toBeGreaterThan(0);
  expect(assignmentTests.every(test => test.passed)).toBe(true);
} finally {
  await client?.close(); await browser.close(); companion.kill(); await rm(home, { recursive: true, force: true });
}
