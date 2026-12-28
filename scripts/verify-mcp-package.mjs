import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const dir = await mkdtemp(path.join(os.tmpdir(), "runium-package-check-"));
let client;
try {
  execFileSync(process.execPath, ["mcp/package/build.mjs"], { stdio: "ignore" });
  const pack = JSON.parse(execFileSync("npm", ["pack", "./mcp/package/artifact", "--json", "--pack-destination", dir], { encoding: "utf8" }));
  execFileSync("npm", ["install", "--prefix", dir, "--offline", "--ignore-scripts", "--no-audit", "--no-fund", path.join(dir, pack[0].filename)], { stdio: "ignore" });
  const bin = path.join(dir, "node_modules/.bin/runium-mcp");
  const doctor = JSON.parse(execFileSync(bin, ["doctor"], { encoding: "utf8" }));
  if (!doctor.supportedNode) throw new Error("Node 24 or later is required.");
  client = new Client({ name: "package-verification", version: "1" });
  await client.connect(new StdioClientTransport({ command: bin, args: ["stdio"] }));
  const { tools } = await client.listTools();
  if (!tools.some(tool => tool.name === "run_workflow") || !tools.some(tool => tool.name === "propose_text_replacements") || tools.length !== doctor.tools) throw new Error("Tool discovery mismatch.");
  console.log(JSON.stringify({ installed: true, tools: tools.length, node: doctor.node }));
} finally { await client?.close(); await rm(dir, { recursive: true, force: true }); }
