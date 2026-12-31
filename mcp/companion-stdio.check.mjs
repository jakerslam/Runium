import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

// The real stdio MCP process talks to a disposable HTTP fixture that represents
// the paired loopback companion. No real browser, credentials or pairing state
// are accessed; the observed workspace failure is replayed at its HTTP boundary.
test("stdio distinguishes workspace/registration failures from disconnected transport", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "runium-stdio-status-"));
  const token = "a".repeat(64);
  let registrationDenied = true;
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let input = "";
    for await (const piece of req) input += piece;
    requests.push(req.url);
    const reply = (status, json) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(json));
    };
    if (req.url === "/register") return registrationDenied
      ? reply(409, { error: "No paired browser workspace" }) : reply(200, { token });
    if (req.url === "/agent") {
      assert.equal(req.headers.authorization, "Bearer " + token);
      const { tool } = JSON.parse(input);
      if (tool === "get_git_status") return reply(504, { error: "Could not find HEAD." });
      if (tool === "build_project") return reply(403, { error: "Permission denied" });
      return reply(200, { result: { projectId: "fixture" } });
    }
    return reply(200, { ok: true });
  });
  const client = new Client({ name: "stdio-check", version: "1" });
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    await mkdir(path.join(home, ".runium-mcp"));
    await writeFile(path.join(home, ".runium-mcp", "session.json"), JSON.stringify({ port, admin: token }));
    const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: String(port) };
    const installedBin = process.env.RUNIUM_STDIO_TEST_BIN;
    await client.connect(new StdioClientTransport({ command: installedBin || process.execPath,
      args: installedBin ? ["stdio"] : ["mcp/companion.mjs", "stdio"], env }));
    const { tools } = await client.listTools();
    assert.ok(tools.some(tool => tool.name === "get_git_status"));
    const status = () => client.callTool({ name: "get_git_status", arguments: {} });
    const denied = await status();
    registrationDenied = false;
    let result = await status();
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, "Could not find HEAD.");
    assert.equal(denied.isError, true);
    assert.equal(denied.content[0].text, "No paired browser workspace");
    result = await client.callTool({ name: "build_project", arguments: {} });
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, "Permission denied");
    result = await client.callTool({ name: "get_workspace_info", arguments: {} });
    assert.equal(result.isError, undefined);
    assert.deepEqual(JSON.parse(result.content[0].text), { projectId: "fixture" });
    assert.equal(requests.filter(url => url === "/register").length, 2, "valid application errors must not drop the registered agent");
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    result = await status();
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Start the companion and pair Runium\./);
  } finally {
    await client.close();
    if (server.listening) {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
    await rm(home, { recursive: true, force: true });
  }
});
