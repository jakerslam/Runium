// Exercise a disposable Runium browser workspace against a pinned real repository.
// Start the dev server and set RUNIUM_SELF_HOST_URL if it is not on port 5399.
import { chromium } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const origin = process.env.RUNIUM_SELF_HOST_URL || "http://127.0.0.1:5399";
const revision = process.env.RUNIUM_SELF_HOST_REVISION || "a3fb593dcf484f882cbe6c5c12276c236b20af8a";
const home = await mkdtemp(path.join(os.tmpdir(), "runium-selfhost-"));
const port = process.env.RUNIUM_SELF_HOST_MCP_PORT || "43237";
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port, RUNIUM_MCP_ORIGINS: new URL(origin).origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
const browser = await chromium.launch();
const calls = [];
let client;
const start = performance.now();
try {
  let code;
  for (let i = 0; i < 100 && !code; i++) {
    try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; } catch {}
    if (!code) await new Promise(resolve => setTimeout(resolve, 100));
  }
  if (!code) throw new Error("Companion did not start.");
  const page = await browser.newPage();
  await page.goto(origin + "#/home/overview");
  await page.getByRole("dialog", { name: "Welcome to Runium" }).getByRole("button", { name: "Continue locally" }).click();
  await page.getByRole("button", { name: "Import project", exact: true }).click();
  await page.getByRole("button", { name: /GitHub repository/ }).click();
  if (process.env.RUNIUM_SELF_HOST_GH_AUTH === "1") {
    await page.getByText("Connect GitHub", { exact: true }).click();
    await page.getByLabel("GitHub token", { exact: true }).fill(execFileSync("gh", ["auth", "token"], { encoding: "utf8" }).trim());
    await page.getByRole("button", { name: "Verify and connect" }).click();
    await page.getByText(/Connected as /).waitFor();
  }
  await page.getByLabel("Repository URL").fill("https://github.com/jakerslam/Runium/tree/" + revision);
  await page.getByText("Advanced import options").click();
  await page.getByLabel("Repository paths to import (optional)").fill([
    "package.json", "src/runtime/vibeApiClient.ts", "src/runtime/vibeApiClient.test.ts",
  ].join("\n"));
  await page.getByRole("button", { name: "Import repository", exact: true }).click();
  try { await page.waitForURL(/#\/studio\//, { timeout: 120000 }); }
  catch (error) { throw new Error("Import did not open: " + (await page.getByRole("alert").allTextContents()).join(" | "), { cause: error }); }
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
  client = new Client({ name: "runium-self-host", version: "1" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
  await client.callTool({ name: "get_workspace_info", arguments: {} });
  const agent = page.locator("article").filter({ hasText: "runium-self-host" });
  await agent.getByRole("combobox").click();
  await page.getByRole("option", { name: /Development/ }).click();
  await agent.getByRole("button", { name: "Authorize agent" }).click();
  await agent.getByRole("button", { name: "Revoke access" }).waitFor();
  const call = async (name, args = {}) => {
    const then = performance.now();
    const response = await client.callTool({ name, arguments: args });
    calls.push({ name, ms: Math.round(performance.now() - then), bytes: Buffer.byteLength(response.content[0].text), error: !!response.isError });
    if (response.isError) throw new Error(response.content[0].text);
    return JSON.parse(response.content[0].text);
  };
  const info = await call("get_workspace_info");
  const source = await call("read_file", { path: "src/runtime/vibeApiClient.ts" });
  const test = await call("read_file", { path: "src/runtime/vibeApiClient.test.ts" });
  if (!source.content || !test.content) throw new Error("Imported source is missing.");
  const old = 'try { event = JSON.parse(data) as StreamEvent; } catch { throw new Error("The provider returned an invalid stream. Retry the request."); }';
  const replacement = 'try {\n      const parsed: unknown = JSON.parse(data);\n      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid event");\n      event = parsed as StreamEvent;\n    } catch { throw new Error("The provider returned an invalid stream. Retry the request."); }';
  const testAnchor = '  it("handles CRLF split across chunks and rejects malformed frames", async () => {';
  const testAddition = `  it("rejects a null stream event with a readable error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("data: null\\n\\n")));
    await expect(streamVibeChat("openai", "key", "model", [], new AbortController().signal,
      () => {}, () => {})).rejects.toThrow("invalid stream");
  });

` + testAnchor;
  const proposal = await call("propose_text_replacements", { revision: info.revision, replacements: [
    { path: "src/runtime/vibeApiClient.ts", oldText: old, newText: replacement },
    { path: "src/runtime/vibeApiClient.test.ts", oldText: testAnchor, newText: testAddition },
  ] });
  await call("apply_file_changes", { proposalId: proposal.proposalId });
  let tests;
  try { tests = await call("run_tests", { path: "src/runtime/vibeApiClient.test.ts" }); }
  catch (error) { tests = { failed: true, error: error.message }; }
  let build;
  try { build = await call("build_project"); }
  catch (error) { build = { failed: true, error: error.message }; }
  let git;
  try { git = await call("get_git_status"); }
  catch (error) { git = { failed: true, error: error.message }; }
  const exported = await call("export_files", { paths: ["src/runtime/vibeApiClient.ts", "src/runtime/vibeApiClient.test.ts"] });
  if (process.env.RUNIUM_SELF_HOST_EXPORT) await writeFile(process.env.RUNIUM_SELF_HOST_EXPORT, Buffer.from(exported.archiveBase64, "base64"));
  const gitOperations = [];
  for (const operation of ["stage", "commit"]) {
    try {
      const paths = ["src/runtime/vibeApiClient.ts", "src/runtime/vibeApiClient.test.ts"];
      const proposed = await call("propose_git_change", { operation, paths, ...(operation === "commit"
        ? { message: "fix(vibe): reject invalid stream events", name: "Runium Dogfood", email: "dogfood@example.invalid" } : {}) });
      const approve = page.getByRole("button", { name: "Approve proposal" }).first();
      await approve.click({ timeout: 10000 });
      await call("apply_git_change", { proposalId: proposed.proposalId });
      gitOperations.push({ operation, completed: true });
    } catch (error) { gitOperations.push({ operation, error: error.message }); break; }
  }
  const report = { revision, gitOperations, sourceScope: info.sourceScope, tests, build, git, exportFormat: exported.format, calls, elapsedMs: Math.round(performance.now() - start) };
  console.log(JSON.stringify(report, null, 2));
  if (process.env.RUNIUM_SELF_HOST_REPORT) await writeFile(process.env.RUNIUM_SELF_HOST_REPORT, JSON.stringify(report, null, 2));
} finally {
  await client?.close(); await browser.close(); companion.kill(); await rm(home, { recursive: true, force: true });
}
