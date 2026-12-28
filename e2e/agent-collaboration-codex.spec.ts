import { expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// Opt in to a real Codex CLI session using an already installed Ollama model.
// No user Codex configuration or credentials are copied into the fixture.
test("Codex retrieves and responds to a project instruction", async ({ page, baseURL }) => {
  test.skip(process.env.RUNIUM_REAL_CODEX !== "1", "Requires local Codex and Ollama");
  test.setTimeout(240_000);
  const home = await mkdtemp(join(tmpdir(), "runium-collaboration-codex-"));
  const listener = createServer();
  await new Promise<void>(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = String((listener.address() as { port: number }).port);
  await new Promise<void>(resolve => listener.close(() => resolve()));
  const env = { PATH: process.env.PATH, HOME: home, USERPROFILE: home, LANG: process.env.LANG,
    TMPDIR: tmpdir(), CODEX_HOME: join(home, ".codex"), RUNIUM_MCP_PORT: port,
    RUNIUM_MCP_ORIGINS: new URL(baseURL!).origin };
  const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
  let codex: ReturnType<typeof spawn> | undefined;
  try {
    let code = "";
    for (let i = 0; i < 100 && !code; i++) {
      try { code = JSON.parse(await readFile(join(home, ".runium-mcp/session.json"), "utf8")).code; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    expect(code).toMatch(/^[a-f0-9]{64}$/);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Agents", exact: true }).first().click();
    const owner = page.getByRole("dialog", { name: "Project agents" });
    await owner.getByRole("button", { name: "Associate agent", exact: true }).click();
    await owner.getByLabel("Agent name").fill("Codex verification");
    for (const label of ["Read shared conversations", "Search shared user prompts", "Retrieve instructions",
      "Acknowledge instructions", "Publish conversation responses", "Report activity"])
      await owner.getByLabel(label, { exact: true }).check();
    await owner.getByRole("button", { name: "Associate agent", exact: true }).click();
    const token = await owner.getByLabel("Agent credential").inputValue();
    await owner.getByRole("button", { name: "Dismiss credential" }).click();
    await owner.getByLabel("Leave an instruction").fill("Inspect the budget ledger requirement and report your findings.");
    await owner.getByRole("button", { name: "Save instruction" }).click();
    await expect(owner.getByText("Instruction saved.", { exact: false })).toBeVisible();
    await owner.getByRole("button", { name: "Close project agents" }).click();
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await page.getByRole("button", { name: "Agent access" }).click();
    await owner.getByText("Access and permissions").click();
    await owner.getByLabel("Share this conversation with Codex verification").check();
    await owner.getByRole("button", { name: "Close project agents" }).click();
    await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
    // Add a disposable human prompt to the explicitly shared test conversation.
    await page.evaluate(() => {
      const project = localStorage.getItem("lycium.code-studio.active-project.v1");
      const key = "runium:vibe:thread:v2:" + project;
      const collection = JSON.parse(localStorage.getItem(key) || "null");
      if (!collection?.active?.collaboration?.sharedWithAgents?.length) throw new Error("Shared thread was not saved.");
      collection.active.messages.push({ role: "user", content: "Preserve the budget ledger.", time: Date.now(),
        identity: { id: "fixture-budget-prompt", author: { id: "fixture-owner", kind: "human", displayName: "Owner" }, origin: "local" } });
      localStorage.setItem(key, JSON.stringify(collection));
    });
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    const dialog = page.locator("dialog.rn-ai-connections");
    await dialog.getByRole("button", { name: /External coding agents/ }).click();
    await dialog.getByRole("button", { name: "Codex", exact: true }).click();
    await dialog.getByText("Connection settings").click();
    await dialog.getByLabel("Loopback port").fill(port);
    await dialog.getByText("Use a pairing code instead").click();
    await dialog.getByLabel("Pairing code", { exact: true }).fill(code);
    await dialog.getByRole("button", { name: "Review workspace access" }).click();
    await dialog.getByRole("button", { name: "Authorize workspace" }).click();
    await expect(dialog.getByText("Workspace paired", { exact: true })).toBeVisible();
    await mkdir(env.CODEX_HOME);
    const prompt = "Use Runium MCP tools only. Call get_collaboration_identity first. If access is pending, wait briefly and retry " +
      "that same tool until it succeeds before proceeding. Then call search_project_prompts with query " +
      "'budget ledger', then retrieve_agent_instructions, then acknowledge_agent_instruction with the returned ID. " +
      "Call list_files, report_agent_activity, and publish_agent_response with the same instruction ID and a brief finding. " +
      "Call every named tool.";
    codex = spawn(process.env.RUNIUM_CODEX_BIN || "codex", [
      "exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--json",
      "--oss", "--local-provider", "ollama", "--model", process.env.RUNIUM_CODEX_MODEL || "gemma4:12b",
      "--sandbox", "read-only",
      "-c", 'model_provider="ollama"',
      "-c", "mcp_servers.runium.command=" + JSON.stringify(process.execPath),
      "-c", "mcp_servers.runium.args=" + JSON.stringify([resolve("mcp/companion.mjs"), "stdio"]),
      "-c", 'mcp_servers.runium.env_vars=["HOME","RUNIUM_AGENT_TOKEN","RUNIUM_MCP_PORT"]',
      "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"', prompt,
    ], { cwd: home, env: { ...env, RUNIUM_AGENT_TOKEN: token }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "", errors = "", done = false;
    codex.stdout?.on("data", chunk => { output += chunk; });
    codex.stderr?.on("data", chunk => { errors = (errors + chunk).slice(-2000); });
    const completion = new Promise<number | null>((resolve, reject) => {
      codex!.once("error", reject);
      codex!.once("close", value => { done = true; resolve(value); });
    });
    for (let i = 0; i < 1200 && !done; i++) {
      const pending = dialog.getByRole("button", { name: "Authorize agent", exact: true });
      if (await pending.count()) await pending.first().click();
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    if (!done) { codex.kill("SIGTERM"); throw new Error("Codex session timed out."); }
    const exit = await completion;
    const events = output.split("\n").filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return {}; } });
    const calls = events.filter(event => event.type === "item.completed" && event.item?.type === "mcp_tool_call")
      .map(event => ({ tool: event.item.tool, failed: Boolean(event.item.error) || event.item.status === "failed" || Boolean(event.item.result?.isError) }));
    const successful = calls.filter(call => !call.failed).map(call => call.tool);
    if (exit) console.error(JSON.stringify({ exit, calls, stderr: errors.replaceAll(token, "[REDACTED]"),
      errors: events.filter(event => event.type === "error").map(event => String(event.message).replaceAll(token, "[REDACTED]")) }));
    expect({ exit, calls, stderr: errors }).toMatchObject({ exit: 0 });
    console.log(JSON.stringify({ client: "Codex CLI", calls }));
    for (const tool of ["get_collaboration_identity", "search_project_prompts", "retrieve_agent_instructions", "acknowledge_agent_instruction",
      "list_files", "report_agent_activity", "publish_agent_response"]) expect(successful).toContain(tool);
    await dialog.getByRole("button", { name: "Close AI Connections" }).click();
    await page.getByRole("button", { name: "Agents", exact: true }).first().click();
    await expect(owner.getByText("responded", { exact: true })).toBeVisible();
    console.log(JSON.stringify({ client: "Codex CLI", model: process.env.RUNIUM_CODEX_MODEL || "gemma4:12b", successful }));
  } finally {
    codex?.kill("SIGTERM");
    companion.kill();
    await rm(home, { recursive: true, force: true });
  }
});
