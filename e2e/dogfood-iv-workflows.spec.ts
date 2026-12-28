import { expect, test } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Real local protocol companion, with UI editing and explicit project authorization.
test("Dogfood IV hybrid edits reject stale agent proposals", async ({ page, baseURL }, info) => {
  test.setTimeout(120_000);
  const home = await mkdtemp(path.join(tmpdir(), "runium-iv-hybrid-"));
  const port = String(43900 + info.workerIndex);
  const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
    RUNIUM_MCP_ORIGINS: new URL(baseURL!).origin };
  const server = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
  const client = new Client({ name: "dogfood-iv-hybrid", version: "1" });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const item = result.content[0];
    if (!item || item.type !== "text" || result.isError) throw Error(item?.type === "text" ? item.text : "Invalid tool response");
    return JSON.parse(item.text);
  };
  try {
    let code = "";
    await expect.poll(async () => {
      try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; } catch {}
      return Boolean(code);
    }, { timeout: 30_000 }).toBe(true);
    await page.goto("/workspace");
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
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
    const requestAccess = await client.callTool({ name: "get_workspace_info", arguments: {} });
    expect(requestAccess.isError).toBe(true);
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections" }).click();
    await page.getByRole("button", { name: /Workspace paired/ }).click();
    await page.getByRole("combobox", { name: /Permission for dogfood-iv-hybrid/ }).click();
    await page.getByRole("option", { name: "Development session" }).click();
    await page.getByRole("button", { name: "Authorize agent" }).click();
    await page.getByRole("button", { name: "Revoke access" }).waitFor();
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    const initial = await call("get_workspace_info");
    const editor = page.getByRole("textbox", { name: "Code editor index.html" });
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("<main><h1>Human revision</h1></main>");
    await expect.poll(async () => (await call("read_file", { path: "index.html" })).content).toContain("Human revision");
    await expect(call("propose_file_changes", { revision: initial.revision,
      changes: [{ path: "index.html", content: "stale overwrite" }] })).rejects.toThrow(/conflict/i);
    // Autosave and idle formatting can advance the revision after a read.
    // Re-read only on a revision conflict and keep other failures visible.
    let applied = false;
    for (let attempt = 0; attempt < 8 && !applied; attempt++) {
      const current = await call("get_workspace_info");
      try {
        const proposal = await call("propose_file_changes", { revision: current.revision,
          changes: [{ path: "index.html", content: "<main><h1>Reviewed revision</h1></main>" }] });
        await call("apply_file_changes", { proposalId: proposal.proposalId });
        applied = true;
      } catch (error) {
        if (!(error instanceof Error) || !/revision conflict/i.test(error.message)) throw error;
        await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)));
      }
    }
    expect(applied).toBe(true);
    await expect(editor).toContainText("Reviewed revision");
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Reviewed revision" })).toBeVisible();
    const before = await call("read_file", { path: "index.html" });
    const replacement = await call("propose_text_replacements", { revision: before.revision,
      replacements: [{ path: "index.html", oldText: "Reviewed revision", newText: "Precise MCP edit" }] });
    await call("apply_file_changes", { proposalId: replacement.proposalId });
    const after = await call("read_file", { path: "index.html" });
    expect(after.content).toBe(before.content.replace("Reviewed revision", "Precise MCP edit"));
    await expect(editor).toContainText("Precise MCP edit");
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Precise MCP edit" })).toBeVisible();
  } finally {
    await client.close().catch(() => {});
    server.kill();
    await rm(home, { recursive: true, force: true }).catch(() => {});
  }
});

test("Dogfood IV mocked Vibe proposal review and recovery", async ({ page }) => {
  let turn = 0;
  await installVibeProviderMock(page, route => {
    turn++;
    if (turn === 1) return route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ error: "temporary provider failure" }) });
    const title = turn === 2 ? "Rejected weather card" : "Weather station";
    const proposal = JSON.stringify({ changes: [{ path: "index.html", content: "<main><h1>" + title + "</h1></main>" }] });
    return route.fulfill({ status: 200, headers: { "content-type": "text/event-stream" }, body: vibeEventStream("A weather card proposal. " + proposal) });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("checkbox", { name: /Allow project file context/ }).check();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Build a weather card.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert")).toContainText("temporary provider failure");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByRole("button", { name: "Changes (1)" }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByLabel("Message Runium").fill("Try a clearer weather card.");
  await page.getByRole("button", { name: "Send message" }).click();
  const changes = page.getByRole("button", { name: "Changes (1)" });
  if (await changes.getAttribute("aria-pressed") !== "true") await changes.click();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator('iframe[title="Runium Preview"]').locator("h1")).toHaveText("Weather station");
});
