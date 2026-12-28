import { expect, test } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Real MCP SDK clients, stdio transport, companion and browser dispatch.
// The project and home directory are disposable.
test("two authorized MCP agents retrieve, acknowledge and respond independently", async ({ page, baseURL }) => {
  test.setTimeout(90000);
  const home = await mkdtemp(join(tmpdir(), "runium-agent-mcp-"));
  const listener = createServer();
  await new Promise<void>(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = String((listener.address() as { port: number }).port);
  await new Promise<void>(resolve => listener.close(() => resolve()));
  const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
    RUNIUM_MCP_ORIGINS: new URL(baseURL!).origin };
  const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
  const clients: Client[] = [];
  const timings: Record<string, number[]> = {};
  const measure = async <T>(name: string, action: () => Promise<T>): Promise<T> => {
    const start = performance.now();
    const result = await action();
    (timings[name] ??= []).push(Math.round((performance.now() - start) * 100) / 100);
    return result;
  };
  const snapshotBytes = (projectId: string) => page.evaluate(async id => {
    const modulePath = "/src/runtime/agentCollaboration.ts";
    const { agentCollaboration } = await import(/* @vite-ignore */ modulePath) as typeof import("../src/runtime/agentCollaboration");
    return new TextEncoder().encode(JSON.stringify(await agentCollaboration.load(id))).length;
  }, projectId);
  let initialSnapshotBytes = 0;
  try {
    let code = "";
    for (let i = 0; i < 100 && !code; i++) {
      try { code = JSON.parse(await readFile(join(home, ".runium-mcp/session.json"), "utf8")).code; }
      catch { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    expect(code).toMatch(/^[a-f0-9]{64}$/);
    await page.goto("/workspace");
    const agents = page.getByRole("button", { name: "Agents", exact: true }).first();
    await agents.click();
    const owner = page.getByRole("dialog", { name: "Project agents" });
    const credentials: string[] = [];
    for (const name of ["Dot", "Dash"]) {
      await owner.getByRole("button", { name: "Associate agent", exact: true }).click();
      await owner.getByLabel("Agent name").fill(name);
      for (const label of ["Read shared conversations", "Search shared user prompts", "Read shared agent responses",
        "Publish conversation responses", "Retrieve instructions", "Acknowledge instructions", "Report activity", "Read assignments"])
        await owner.getByLabel(label, { exact: true }).check();
      await owner.getByRole("button", { name: "Associate agent", exact: true }).click();
      const credential = owner.getByLabel("Agent credential");
      await expect(credential).toBeVisible();
      credentials.push(await credential.inputValue());
      await owner.getByRole("button", { name: "Dismiss credential" }).click();
      await owner.getByLabel("Leave an instruction").fill(name + " instruction");
      await owner.getByRole("button", { name: "Save instruction" }).click();
      await expect(owner.getByText("Instruction saved. The agent can retrieve it when connected.")).toBeVisible();
    }
    await owner.getByRole("button", { name: "Close project agents" }).click();
    await measure("sessionRestoreMs", async () => {
      await page.reload();
      await agents.click();
      await expect(owner.getByRole("button", { name: /Dot/ })).toBeVisible();
    });
    await owner.getByRole("button", { name: "Close project agents" }).click();
    await measure("agentListRenderMs", async () => {
      await agents.click();
      await expect(owner.getByRole("button", { name: /Dot/ })).toBeVisible();
    });
    await owner.getByRole("button", { name: "Close project agents" }).click();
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
    await dialog.getByLabel("Project permissions").click();
    await page.getByRole("option", { name: "Workspace editing" }).click();
    await dialog.getByRole("button", { name: "Authorize workspace" }).click();
    await expect(dialog.getByText("Workspace paired", { exact: true })).toBeVisible();
    const call = async (client: Client, name: string, args = {}) => {
      const result = await measure(name + "Ms", () => client.callTool({ name, arguments: args }));
      if (result.isError) throw new Error((result.content[0] as { text: string }).text);
      return JSON.parse((result.content[0] as { text: string }).text);
    };
    const ids: string[] = [];
    let projectId = "";
    for (const [index, name] of ["Dot", "Dash"].entries()) {
      const client = new Client({ name: "collaboration-" + name, version: "1.0.0" });
      clients.push(client);
      await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"],
        env: { ...env, RUNIUM_AGENT_TOKEN: credentials[index] } }));
      // First call registers this client with the companion.
      await client.callTool({ name: "get_collaboration_identity", arguments: {} });
      const card = dialog.locator("article").filter({ hasText: "collaboration-" + name });
      await card.getByRole("button", { name: "Authorize agent" }).click();
      await expect(card.getByRole("button", { name: "Revoke access" })).toBeVisible();
      await card.getByText("Permission for " + "collaboration-" + name).click();
      await page.getByRole("option", { name: "Workspace editing" }).click();
      await card.getByRole("button", { name: "Update permission" }).click();
      await expect(card.getByText("Workspace editing", { exact: false }).first()).toBeVisible();
      const identity = await call(client, "get_collaboration_identity");
      ids.push(identity.agentId);
      projectId = identity.projectId;
      if (index === 0) initialSnapshotBytes = await snapshotBytes(projectId);
      const { instructions } = await call(client, "retrieve_agent_instructions");
      expect(instructions.map((item: { text: string }) => item.text)).toEqual([name + " instruction"]);
      const instructionId = instructions[0].id;
      await call(client, "acknowledge_agent_instruction", { instructionId });
      await call(client, "report_agent_activity", { kind: "progress", summary: name + " inspected source" });
      const files = await call(client, "list_files");
      expect(files.files.length).toBeGreaterThan(0);
      await call(client, "publish_agent_response", { instructionId, text: name + " response" });
    }
    expect(ids[0]).not.toBe(ids[1]);
    // Seed real coordination tasks, then assign through the same owner action
    // used by the UI. The MCP client must see only its own assignment.
    const tasks = await page.evaluate(async ({ projectId, ids }) => {
      const providerPath = "/src/runtime/coordination/providers.ts";
      const assignmentPath = "/src/runtime/agentCollaborationTasks.ts";
      const { LocalCoordinationProvider } = await import(/* @vite-ignore */ providerPath) as typeof import("../src/runtime/coordination/providers");
      const { assignCollaborationTask } = await import(/* @vite-ignore */ assignmentPath) as typeof import("../src/runtime/agentCollaborationTasks");
      const provider = new LocalCoordinationProvider(projectId);
      const result = [];
      for (const [index, agentId] of ids.entries()) {
        const task = await provider.createTask({ projectId, title: index ? "Verify correction" : "Implement correction" });
        result.push(await assignCollaborationTask(projectId, task.id, agentId, task.revision));
      }
      return result;
    }, { projectId, ids });
    for (const [index, client] of clients.entries()) {
      const assigned = await call(client, "list_assigned_agent_tasks");
      expect(assigned.tasks.map((task: { id: string }) => task.id)).toEqual([tasks[index]!.id]);
    }
    // Exercise real workspace edits through the paired client.
    const workspace = await call(clients[0]!, "get_workspace_info");
    const files = await call(clients[0]!, "list_files");
    const path = files.files.find((file: string) => file.endsWith(".html")) as string;
    expect(path).toBeTruthy();
    const proposal = await call(clients[0]!, "propose_file_changes", {
      revision: workspace.revision, changes: [{ path, content: "<h1>Agent correction</h1>" }],
    });
    await call(clients[0]!, "apply_file_changes", { proposalId: proposal.proposalId });
    expect((await call(clients[1]!, "read_file", { path })).content).toContain("Agent correction");
    // Seed a disposable, explicitly shared conversation and a private one.
    // The actual browser repository and MCP dispatcher perform retrieval.
    await page.evaluate(({ projectId, agentId }) => {
      const author = { id: "fixture-owner", kind: "human", displayName: "Owner" };
      const agent = { id: agentId, kind: "agent", displayName: "Dot" };
      const thread = {
        id: "shared-fixture", title: "Architecture", updatedAt: Date.now(),
        messages: [
          { role: "user", content: "Preserve the budget ledger", time: 1,
            identity: { id: "prompt-1", author, origin: "local" } },
          { role: "assistant", content: "Ledger reviewed", time: 2,
            identity: { id: "response-1", author: agent, origin: "local" } },
        ],
        collaboration: { mode: "agent", members: [], sessions: [], events: [], sharedWithAgents: [agentId] },
      };
      localStorage.setItem("runium:vibe:thread:v2:" + projectId, JSON.stringify({
        active: thread,
        archived: [{ ...thread, id: "private-fixture", title: "Private", collaboration: { ...thread.collaboration, sharedWithAgents: [] } }],
      }));
    }, { projectId, agentId: ids[0]! });
    const search = await call(clients[0]!, "search_project_prompts", { query: "budget ledger" });
    expect(search.matches.map((message: { id: string }) => message.id)).toEqual(["prompt-1"]);
    const context = await call(clients[0]!, "get_project_conversation", { conversationId: "shared-fixture", aroundMessageId: "prompt-1" });
    expect(context.messages.map((message: { id: string }) => message.id)).toEqual(["prompt-1", "response-1"]);
    expect((await call(clients[1]!, "search_project_prompts", { query: "budget ledger" })).matches).toEqual([]);
    expect((await clients[0]!.callTool({ name: "get_project_conversation", arguments: { conversationId: "private-fixture" } })).isError).toBeTruthy();
    expect((await clients[0]!.callTool({ name: "acknowledge_agent_instruction", arguments: {
      instructionId: "unknown-or-other-agent",
    } })).isError).toBeTruthy();
    const previous = await call(clients[1]!, "get_collaboration_identity");
    await clients[1]!.close();
    const reconnected = new Client({ name: "collaboration-Dash-reconnected", version: "1.0.0" });
    clients.push(reconnected);
    await reconnected.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"],
      env: { ...env, RUNIUM_AGENT_TOKEN: credentials[1] } }));
    await reconnected.callTool({ name: "get_collaboration_identity", arguments: {} });
    const reconnectCard = dialog.locator("article").filter({ hasText: "collaboration-Dash-reconnected" });
    await reconnectCard.getByRole("button", { name: "Authorize agent" }).click();
    const current = await call(reconnected, "get_collaboration_identity");
    expect(current.agentId).toBe(previous.agentId);
    expect(current.connectionId).not.toBe(previous.connectionId);
    const dotCard = dialog.locator("article").filter({ hasText: "collaboration-Dot" });
    await dotCard.getByRole("button", { name: "Revoke access" }).click();
    expect((await clients[0]!.callTool({ name: "get_collaboration_identity", arguments: {} })).isError).toBeTruthy();
    expect((await call(reconnected, "get_collaboration_identity")).agentId).toBe(ids[1]);
    await dialog.getByRole("button", { name: "Close AI Connections" }).click();
    await measure("activityRenderMs", async () => {
      await agents.click();
      await expect(owner.getByText("Dot response", { exact: true })).toBeVisible();
    });
    await owner.getByRole("button", { name: "Close project agents" }).click();
    if (process.env.RUNIUM_COLLABORATION_METRICS) {
      await writeFile(process.env.RUNIUM_COLLABORATION_METRICS, JSON.stringify({
        client: "MCP SDK stdio", browser: "Chromium", agents: 2, timings,
        publicSnapshotBytes: { initial: initialSnapshotBytes, final: await snapshotBytes(projectId) },
      }, null, 2) + "\n");
    }
  } finally {
    await Promise.all(clients.map(client => client.close().catch(() => {})));
    companion.kill();
    await rm(home, { recursive: true, force: true });
  }
});
