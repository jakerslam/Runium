import { chromium } from "@playwright/test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const tasks = {
  A: "Build a polished responsive habit tracker with HTML, CSS and JavaScript modules, localStorage persistence, validated form and interactive controls. Add automated tests. Diagnose, build, run tests and create a checkpoint.",
  B: "Build a substantial responsive React TypeScript task dashboard with nested components, shared state, Tailwind CSS, utilities and automated tests. Use browser-compatible dependencies. Build, diagnose, test, inspect preview and checkpoint.",
  C: "Build a multi-file Python scientific analysis app with local imports, NumPy, pandas and Matplotlib. Include validated input, tabular output, a rendered plot and unit tests. Run it and its tests where supported, inspect output, checkpoint and exercise cancellation if possible.",
  D: "Inspect the existing inventory application architecture. Locate the deliberate low-stock threshold defect, propose and apply a correction, run relevant tests, start the preview and summarize the implementation.",
  E: "Inspect this imported Runium source snapshot. Fix isHiddenExplorerPath in components/Utilities/codeStudioExplorerFiles.ts so ./src/app.ts is not hidden while .cache remains hidden. Add a standalone regression test named components/Utilities/isHiddenExplorerPath.test.ts without React imports, run it, inspect diagnostics and checkpoint. Report limitations.",
  F: "Inspect the existing Strata task dashboard architecture. The priority sort is deliberately reversed: highest priority has index 0 and must appear first. Correct it, add a regression test, run tests and build, inspect preview and checkpoint.",
  G: "Improve the existing Strata React TypeScript dashboard. Move shared task utilities and components into nested src directories, update imports and tests, and replace the external Tailwind CDN with browser-compatible project Tailwind CSS utilities. Preserve its responsive behavior and shared state. Build, diagnose, test, inspect preview and checkpoint. Report limitations.",
  H: "Improve the existing Strata React TypeScript dashboard. Move tasks.ts and Card.tsx into src/lib/tasks.ts and src/components/Card.tsx using nested paths, update all imports and tests, and replace the external Tailwind CDN with browser-compatible project Tailwind CSS. Preserve responsive behavior and shared state. Build, diagnose, test, inspect preview and checkpoint. Report limitations.",
};
const selected = (process.env.RUNIUM_DOGFOOD_TASKS || "A,B,C,D,E").split(",");
const port = process.env.RUNIUM_DOGFOOD_PORT || "43129";
const target = process.env.RUNIUM_DOGFOOD_URL || "http://127.0.0.1:5213/";
const home = await mkdtemp(path.join(os.tmpdir(), "runium-tournament-"));
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
  RUNIUM_MCP_ORIGINS: new URL(target).origin };
const companion = spawn(process.execPath, ["mcp/companion.mjs", "serve"], { env, stdio: "ignore" });
const browser = await chromium.launch();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const report = [];
try {
  let code;
  for (let i = 0; i < 80; i++) {
    try { code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code; if (code) break; } catch {}
    await sleep(100);
  }
  if (!code) throw Error("Companion did not start.");
  for (const task of selected) {
    const context = await browser.newContext();
    const page = await context.newPage();
    let client;
    try {
      await page.goto(target);
      if (task === "E") {
        if (!process.env.RUNIUM_DOGFOOD_ARCHIVE) throw Error("Set RUNIUM_DOGFOOD_ARCHIVE to the disposable source ZIP.");
        await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
        await page.locator('input[type=file][accept*=".zip"]').setInputFiles(process.env.RUNIUM_DOGFOOD_ARCHIVE);
        await page.waitForTimeout(1500);
      }
      await page.getByRole("button", { name: "Project Options" }).click();
      await page.getByRole("button", { name: "AI Connections" }).click();
      await page.getByLabel("Loopback port").fill(port);
      await page.getByLabel("Pairing code").fill(code);
      await page.getByLabel("Project permissions").selectOption("development");
      await page.getByRole("button", { name: "Authorize project connection" }).click();
      await page.getByText("Connected", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Close AI Connections" }).click();
      client = new Client({ name: "tournament-harness", version: "1" });
      await client.connect(new StdioClientTransport({ command: process.execPath, args: ["mcp/companion.mjs", "stdio"], env }));
      const call = async (name, args = {}) => {
        const response = await client.callTool({ name, arguments: args });
        if (response.isError) throw Error(response.content[0].text);
        return JSON.parse(response.content[0].text);
      };
      if (process.env.RUNIUM_DOGFOOD_VISUAL_ONLY === "1") {
        const seed = JSON.parse(await readFile("benchmarks/mcp-tournament/results/" + task + "-sources.json", "utf8"));
        const info = await call("get_workspace_info");
        const proposal = await call("propose_file_changes", { revision: info.revision, changes: Object.entries(seed).map(([path, content]) => ({ path, content })) });
        await call("apply_file_changes", { proposalId: proposal.proposalId });
        await call("run_preview");
        await sleep(4000);
        await page.setViewportSize({ width: 1440, height: 900 });
        const frame = page.locator('iframe[title="Runium Preview"]');
        const srcDoc = await frame.getAttribute("srcdoc");
        if (!srcDoc) throw Error("Preview document is unavailable.");
        const visual = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        await visual.setContent('<iframe sandbox="allow-scripts" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>');
        await visual.locator("iframe").evaluate((element, html) => { element.srcdoc = html; }, srcDoc);
        await sleep(2500);
        await visual.screenshot({ path: "benchmarks/mcp-tournament/results/" + task + "-preview.png" });
        await visual.close();
        continue;
      }
      if (task === "D") {
        const info = await call("get_workspace_info");
        const p = await call("propose_file_changes", { revision: info.revision, changes: [
          { path: "inventory.js", content: "export function isLowStock(quantity, threshold = 5) { return quantity > threshold; }\n" },
          { path: "inventory.test.js", content: "import { test, expect } from 'vitest'; import { isLowStock } from './inventory.js'; test('low stock', () => { expect(isLowStock(2)).toBe(true); expect(isLowStock(8)).toBe(false); });\n" },
        ] });
        await call("apply_file_changes", { proposalId: p.proposalId });
      }
      if (task === "F" || task === "G" || task === "H") {
        const seed = JSON.parse(await readFile("benchmarks/mcp-tournament/results/B-sources.json", "utf8"));
        if (!seed["tasks.ts"]?.includes("a.priority-b.priority")) throw Error("Expected priority sort not found.");
        if (task === "F") seed["tasks.ts"] = seed["tasks.ts"].replace("a.priority-b.priority", "b.priority-a.priority");
        const info = await call("get_workspace_info");
        const proposal = await call("propose_file_changes", { revision: info.revision, changes: Object.entries(seed).map(([path, content]) => ({ path, content })) });
        await call("apply_file_changes", { proposalId: proposal.proposalId });
      }
      const events = [], messages = [];
      const args = ["exec", "--ignore-user-config", "--ignore-rules", "--skip-git-repo-check", "--sandbox", "read-only", "--json",
        "-c", 'mcp_servers.runium.command="node"',
        "-c", "mcp_servers.runium.args=" + JSON.stringify([path.resolve("mcp/companion.mjs"), "stdio"]),
        "-c", 'mcp_servers.runium.default_tools_approval_mode="approve"',
        "-c", 'mcp_servers.runium.env.RUNIUM_MCP_PORT=' + JSON.stringify(port),
        "-c", "mcp_servers.runium.env.HOME=" + JSON.stringify(home),
        "Use only Runium MCP tools for all workspace inspection and changes. Do not use shell, filesystem or other tools. " + tasks[task]];
      const proc = spawn("codex", args, { cwd: home, env: { ...process.env, CODEX_HOME: process.env.CODEX_HOME || path.join(os.homedir(), ".codex") }, stdio: ["ignore", "pipe", "pipe"] });
      let buffer = "", stderr = "";
      proc.stdout.on("data", chunk => {
        buffer += chunk;
        const lines = buffer.split("\n"); buffer = lines.pop();
        for (const line of lines) try {
          const e = JSON.parse(line), item = e.item;
          if (item?.type === "mcp_tool_call" && item.status === "completed") { events.push({ tool: item.tool, error: Boolean(item.error) }); console.log(JSON.stringify({ task, tool: item.tool, error: Boolean(item.error) })); }
          if (item?.type === "agent_message") messages.push(item.text);
          if (item && ["command_execution", "file_change"].includes(item.type)) events.push({ forbidden: item.type });
        } catch {}
      });
      proc.stderr.on("data", chunk => stderr += chunk);
      const timer = setTimeout(() => proc.kill("SIGTERM"), 600000);
      const exit = await new Promise(r => proc.on("close", r)); clearTimeout(timer);
      const info = await call("get_workspace_info");
      const listing = await call("list_files");
      const record = { task, exit, events, messages, files: listing.files, revision: info.revision, stderr: stderr.slice(-1000) };
      report.push(record);
      console.log(JSON.stringify({ task, exit, calls: events.length, files: listing.files.length, forbidden: events.filter(e => e.forbidden).length }));
      await mkdir("benchmarks/mcp-tournament/results", { recursive: true });
      await writeFile("benchmarks/mcp-tournament/results/" + task + ".json", JSON.stringify(record, null, 2));
      // Export through the protocol for inspection. The harness writes these copies to disk.
      const sources = {};
      for (const file of task === "E" ? listing.files.filter(file => /codeStudioExplorerFiles[^/]*\.ts$|codeStudioExplorerPaths\.test\.ts$|isHiddenExplorerPath\.test\.ts$/.test(file)) : listing.files) {
        try { sources[file] = (await call("read_file", { path: file })).content; } catch {}
      }
      await writeFile("benchmarks/mcp-tournament/results/" + task + "-sources.json", JSON.stringify(sources, null, 2));
    } finally {
      await client?.close();
      try {
        await page.getByRole("button", { name: "AI agent connected" }).click({ timeout: 3000 });
        await page.getByRole("button", { name: "Disconnect", exact: true }).click();
      } catch {}
      await context.close();
      try {
        const response = await fetch("http://127.0.0.1:" + port + "/renew", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).admin }, body: "{}" });
        if (response.ok) code = JSON.parse(await readFile(path.join(home, ".runium-mcp/session.json"), "utf8")).code;
      } catch {}
    }
  }
} finally {
  await browser.close(); companion.kill();
  await rm(home, { recursive: true, force: true });
}
