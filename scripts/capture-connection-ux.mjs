// Captures the running Runium instance using an isolated browser profile and deterministic services.
// Run against an already running development server with RUNIUM_EVIDENCE_URL if needed.
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const base = process.env.RUNIUM_EVIDENCE_URL ?? "http://localhost:5174";
const output = "docs/quality/evidence/connection-ux-redesign";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,DELETE,OPTIONS", "access-control-allow-headers": "*" };
try {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    let companion = false, granted = false, invalid = true;
    await page.route("**/api/vibe", route => route.fulfill(invalid
      ? { status: 401, json: { error: "Invalid API key. Check the key and retry." } }
      : { json: { models: [{ id: "fixture-model", name: "Fixture model" }] } }));
    await page.route("http://127.0.0.1:43128/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (path === "/pair") return route.fulfill({ headers: cors, json: { token: "a".repeat(64) } });
      if (path === "/models") return route.fulfill({ headers: cors, json: { version: "0.40.25", hardware: {
        platform: "darwin", architecture: "arm64", cores: 11, totalMemory: 18 * 1024 ** 3, freeMemory: 8 * 1024 ** 3, gpu: "unknown"
      }, models: [{ id: "fixture:1b", capabilities: ["completion"] }] } });
      return route.fulfill({ headers: cors, json: {} });
    });
    await page.route("http://127.0.0.1:43127/**", route => {
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (path === "/discover") return route.fulfill(companion
        ? { headers: cors, json: { service: "runium-companion", protocolVersion: 2, version: "0.5.0", instanceId: "a".repeat(32), capabilities: ["terminal-approval"] } }
        : { status: 404, headers: cors, json: {} });
      if (path === "/pair" || path === "/connection-result") return route.fulfill({ headers: cors, json: { state: "approved", token: "b".repeat(64), protocol: 2, expires: Date.now() + 600000 } });
      if (path === "/poll") return route.fulfill({ headers: cors, json: { agents: [{ id: "fixture-agent", name: "Codex", mode: granted ? "read" : null, createdAt: Date.now(), lastActivity: 0 }] } });
      if (path === "/grant") granted = true;
      return route.fulfill({ headers: cors, json: {} });
    });
    await page.route("https://api.githubcopilot.com/mcp/", route => {
      const request = route.request();
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (request.method() !== "POST") return route.fulfill({ status: 405, headers: cors });
      const data = request.postDataJSON();
      if (data.id === undefined) return route.fulfill({ status: 202, headers: cors });
      const result = data.method === "initialize" ? { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "GitHub fixture", version: "1" } }
        : data.method === "tools/list" ? { tools: [{ name: "repository_lookup", description: "Fixture repository lookup", inputSchema: { type: "object" } }] } : {};
      return route.fulfill({ headers: cors, json: { jsonrpc: "2.0", id: data.id, result } });
    });
    await page.goto(base + "/workspace");
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).first().click();
    const d = page.locator("dialog.rn-ai-connections");
    const button = name => d.getByRole("button", { name, exact: typeof name === "string" });
    const shot = async name => { await d.screenshot({ path: `${output}/fixture-${theme}-${name}.png` }); };
    const back = () => button("Back to connections").click();
    await shot("01-home");
    await button(/AI models/).click(); await shot("02-providers");
    await button("Google Gemini").click(); await shot("03-credentials");
    await d.getByLabel("API key", { exact: true }).fill("fixture-secret");
    await button("Connect").click(); await d.getByRole("alert").waitFor(); await shot("19-recovery");
    invalid = false; await button("Connect").click(); await button("Use model").waitFor(); await shot("04-connected-model");
    await button("Use model").click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click(); await shot("20-returning-model");
    await back(); await button(/Local models/).click(); await shot("05-local-unpaired");
    await button("Enter pairing code").click(); await shot("07-local-pairing");
    await d.getByLabel("Pairing code", { exact: true }).fill("a".repeat(64));
    await button("Connect to Ollama").click(); await d.getByLabel("Installed local model").waitFor();
    await d.getByLabel("Installed local model").click(); await page.getByRole("option", { name: /fixture:1b/ }).click();
    await shot("08-local-model");
    await button("Use local model").click();
    await page.getByRole("button", { name: /Local · fixture:1b/ }).click();
    await shot("06-local-companion-paired");
    await back(); await button(/External coding agents/).click(); await shot("09-agents");
    await button("Codex").click(); await d.getByText("Companion not detected").waitFor(); await shot("10-companion-setup");
    companion = true; await button("Check companion").click(); await d.getByText("Companion available").waitFor(); await shot("11-client-configuration");
    await button("Review workspace access").click(); await shot("12-workspace-access");
    await button("Authorize workspace").click();
    // Manual pairing is required by this fixture's /pair path, so use the code fallback.
    if (await d.getByRole("alert").count()) throw new Error("Unexpected agent fixture failure");
    await d.getByText("Workspace paired", { exact: true }).waitFor();
    await button("Authorize agent").click(); await button("Revoke access").waitFor(); await shot("13-agent-connected");
    await back(); await button(/MCP tools/).click(); await shot("14-tools");
    await button(/GitHub Repository tools/).click(); await shot("15-github");
    await d.getByLabel("GitHub token").fill("fixture-secret"); await button("Connect").click();
    await d.getByText("GitHub fixture", { exact: true }).waitFor(); await shot("18-connected-tools");
    await button(/Custom MCP server/).click(); await shot("16-custom");
    await button(/Tool integrations/).click(); await button(/Import configuration/).click(); await shot("17-import");
    await page.close();
  }
} finally { await browser.close(); }
