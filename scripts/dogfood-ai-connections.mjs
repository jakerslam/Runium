// Run against a local Runium dev server. Pass --codex to invoke the signed-in Codex CLI.
import { chromium, expect } from "@playwright/test";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { spawn, execFileSync } from "node:child_process";

const origin = process.env.RUNIUM_DOGFOOD_ORIGIN || "http://127.0.0.1:5201";
const evidenceDir = resolve(process.env.RUNIUM_AI_EVIDENCE_DIR || "docs/quality/evidence/ai-connections");
const directory = mkdtempSync(join(tmpdir(), "runium-ai-dogfood-"));
const prefix = join(directory, "install");
mkdirSync(evidenceDir, { recursive: true });
mkdirSync(prefix);
const port = 43128;
const env = { ...process.env, HOME: directory, RUNIUM_MCP_PORT: String(port), RUNIUM_MCP_ORIGINS: origin };
let companion, browser;
try {
  execFileSync("npm", ["install", "--global", "--prefix", prefix, resolve("mcp/package/releases/runium-local-mcp-0.2.0.tgz")], { env, stdio: "pipe", timeout: 60000 });
  const bin = join(prefix, "bin", "runium-mcp");
  execFileSync(bin, ["doctor"], { env, stdio: "pipe" });
  companion = spawn(bin, ["serve"], { env, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Companion did not start")), 10000);
    companion.stderr.on("data", chunk => { if (String(chunk).includes("listening")) { clearTimeout(timer); resolve(); } });
    companion.once("exit", () => { clearTimeout(timer); reject(Error("Companion exited")); });
  });
  const pairing = execFileSync(bin, ["pair"], { env, encoding: "utf8" });
  const code = pairing.match(/Pairing code: ([a-f0-9]{64})/)?.[1];
  if (!code) throw Error("No pairing code");
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(origin);
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "AI Connections" });
  await dialog.getByRole("tab", { name: "External Agent" }).click();
  if (process.argv.includes("--claude")) await dialog.getByRole("button", { name: "Claude Code" }).click();
  await dialog.getByText("Set up the companion").click();
  await dialog.getByText("Set up the companion").click();
  await dialog.getByText("Advanced settings").click();
  await dialog.getByLabel("Loopback port", { exact: true }).fill(String(port));
  const codeField = dialog.getByRole("textbox", { name: "Pairing code", exact: true });
  await codeField.fill("0".repeat(64));
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByRole("alert")).toContainText("fresh code");
  await page.screenshot({ path: join(evidenceDir, "pairing-error.png") });
  await codeField.fill(code);
  await dialog.getByRole("button", { name: "Authorize workspace" }).click();
  await expect(dialog.getByText("My Sandbox · Read only")).toBeVisible({ timeout: 15000 });
  console.log("Packaged companion paired through the rendered UI.");
  if (process.argv.includes("--claude")) {
    // Local scope and an isolated home keep the user's client configuration untouched.
    execFileSync("claude", ["mcp", "add", "--transport", "stdio", "runium", "--", bin, "stdio"], { env, cwd: directory, stdio: "pipe", timeout: 20000 });
    const listing = execFileSync("claude", ["mcp", "list"], { env, cwd: directory, encoding: "utf8", timeout: 30000 });
    if (!/runium[^\n]*Connected/i.test(listing)) throw Error("Claude did not report a connected MCP server");
    console.log("Claude Code reports the local MCP server connected.");
  }
  if (process.argv.includes("--codex") || process.argv.includes("--codex-setup")) {
    const configHome = join(directory, "codex-config");
    mkdirSync(configHome);
    const clientEnv = { ...env, CODEX_HOME: configHome, PATH: join(prefix, "bin") + delimiter + process.env.PATH };
    execFileSync("codex", ["mcp", "add", "runium", "--", "runium-mcp", "stdio"], { env: clientEnv, cwd: directory, stdio: "pipe", timeout: 20000 });
    execFileSync("codex", ["mcp", "get", "runium"], { env: clientEnv, cwd: directory, stdio: "pipe", timeout: 20000 });
    console.log("Codex MCP configuration verified in an isolated home.");
  }
  if (process.argv.includes("--codex")) {
    const output = await new Promise((resolve, reject) => {
      const proc = spawn("codex", ["exec", "--ignore-user-config", "--ignore-rules", "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral", "--json", "-C", directory,
        "-c", "mcp_servers.runium.command=" + JSON.stringify(bin), "-c", 'mcp_servers.runium.args=["stdio"]',
        "-c", 'mcp_servers.runium.env.RUNIUM_MCP_PORT="' + port + '"', "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(directory),
        "Use only the Runium MCP get_workspace_info tool to inspect the paired workspace. Report whether it succeeded. Do not use shell or filesystem tools."], { stdio: ["ignore", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => { proc.kill(); reject(Error("Codex session timed out")); }, 120000);
      proc.stdout.on("data", chunk => { out += chunk; });
      proc.stderr.resume();
      proc.on("exit", status => { clearTimeout(timer); resolve({ status, out }); });
    });
    const events = output.out.split("\n").flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
    const calls = events.filter(event => event.item?.type === "mcp_tool_call").map(event => ({ tool: event.item.tool, status: event.item.status }));
    console.log("Codex exit:", output.status, "MCP calls:", JSON.stringify(calls));
    if (!calls.some(call => call.tool === "get_workspace_info" && call.status === "completed")) throw Error("Codex did not complete the requested MCP tool call");
    await expect(dialog.getByText(/Codex connected/i)).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: join(evidenceDir, "connected-codex.png") });
  }
  await dialog.getByRole("button", { name: "Disconnect" }).click();
  await expect(dialog.getByText(/Disconnected · Set up/)).toBeVisible();
  console.log("Verified disconnect.");
} finally {
  if (browser) await browser.close();
  if (companion && companion.exitCode === null) {
    const stopped = new Promise(resolve => companion.once("exit", resolve));
    companion.kill(); await stopped;
  }
  rmSync(directory, { recursive: true, force: true });
}
