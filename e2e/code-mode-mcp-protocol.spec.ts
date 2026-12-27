import { expect, test } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("paired MCP client discovers and runs Code Mode only after opt-in", async ({ page, baseURL }) => {
  const home = await mkdtemp(join(tmpdir(), "runium-code-mode-mcp-"));
  const port = "43139";
  const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
    RUNIUM_MCP_ORIGINS: new URL(baseURL!).origin };
  const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
  const client = new Client({ name: "code-mode-protocol-test", version: "1.0.0" });
  try {
    let code = "";
    for (let i = 0; i < 100 && !code; i++) {
      try { code = JSON.parse(await readFile(join(home, ".runium-mcp/session.json"), "utf8")).code; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    expect(code).toMatch(/^[a-f0-9]{64}$/);
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    const dialog = page.locator("dialog.rn-ai-connections");
    await dialog.getByRole("button", { name: /External coding agents/ }).click();
    await dialog.getByRole("button", { name: "Codex" }).click();
    await dialog.getByText("Connection settings").click();
    await dialog.getByLabel("Loopback port").fill(port);
    await dialog.getByText("Use a pairing code instead").click();
    await dialog.getByLabel("Pairing code", { exact: true }).fill(code);
    await dialog.getByRole("button", { name: "Review workspace access" }).click();
    await dialog.getByRole("button", { name: "Authorize workspace" }).click();
    await dialog.getByText("Workspace paired", { exact: true }).waitFor();
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
    expect((await client.listTools()).tools.some(tool => tool.name === "run_code_mode")).toBeTruthy();
    await client.callTool({ name: "get_workspace_info", arguments: {} });
    const card = dialog.locator("article").filter({ hasText: "code-mode-protocol-test" });
    await card.getByRole("button", { name: "Authorize agent" }).click();
    await card.getByRole("button", { name: "Revoke access" }).waitFor();
    const call = (code?: string) => client.callTool({ name: "run_code_mode", arguments: code ? { code } : {} });
    expect((await call()).isError).toBeTruthy();
    await card.getByLabel("Enable experimental read-only Code Mode").check();
    const info = await call();
    expect(info.isError).toBeFalsy();
    const result = await call("async () => { const files = await codemode.list_files({}); return { count: files.files.length }; }");
    expect(result.isError).toBeFalsy();
    expect(JSON.parse((result.content[0] as { text: string }).text).result.count).toBeGreaterThan(0);
    await card.getByLabel("Enable experimental read-only Code Mode").uncheck();
    expect((await call()).isError).toBeTruthy();
  } finally {
    await client.close().catch(() => {});
    companion.kill();
    await rm(home, { recursive: true, force: true });
  }
});
