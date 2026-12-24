// Pair and restart a temporary companion using only the rendered connection UI.
import { chromium, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const url = process.env.RUNIUM_DOGFOOD_URL || "https://runium.vercel.app/";
const home = await mkdtemp(path.join(os.tmpdir(), "runium-return-"));
const port = "43139";
const env = { ...process.env, HOME: home, USERPROFILE: home, RUNIUM_MCP_PORT: port,
  RUNIUM_MCP_ORIGINS: new URL(url).origin };
const bin = path.resolve("mcp/companion.mjs");
let child;
const browser = await chromium.launch();
const context = await browser.newContext();
try {
  await context.grantPermissions(["local-network-access"], { origin: new URL(url).origin });
  const page = await context.newPage();
  let clicks = 0;
  await page.exposeFunction("recordClick", () => clicks++);
  await page.addInitScript(() => document.addEventListener("click", () => window.recordClick(), true));
  async function start() {
    child = spawn(process.execPath, [bin, "serve"], { env, stdio: ["ignore", "ignore", "pipe"] });
    await new Promise((resolve, reject) => {
      child.stderr.on("data", data => { if (String(data).includes("listening")) resolve(); });
      child.once("exit", () => reject(Error("Companion exited before starting.")));
    });
  }
  async function stop() {
    if (child && child.exitCode === null) {
      const exited = new Promise(resolve => child.once("exit", resolve));
      child.kill();
      await exited;
    }
  }
  async function pair() {
    const output = execFileSync(process.execPath, [bin, "pair"], { env, encoding: "utf8" });
    const code = output.match(/Pairing code: ([a-f0-9]{64})/)?.[1];
    if (!code) throw Error("Pairing code unavailable.");
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "AI Connections" });
    await dialog.getByText("Advanced settings").click();
    await dialog.getByLabel("Loopback port").fill(port);
    await dialog.getByLabel("Pairing code", { exact: true }).fill(code);
    await dialog.getByRole("button", { name: "Authorize workspace" }).click();
    await expect(dialog.getByText("Workspace paired", { exact: true })).toBeVisible({ timeout: 15000 });
    return dialog;
  }
  await start();
  await page.goto(url);
  let started = performance.now();
  let dialog = await pair();
  const first = { clicks, ms: Math.round(performance.now() - started) };
  await dialog.getByRole("button", { name: "Disconnect", exact: true }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await stop();
  await start();
  await page.reload();
  clicks = 0;
  started = performance.now();
  dialog = await pair();
  console.log(JSON.stringify({ first, returning: { clicks, ms: Math.round(performance.now() - started) },
    commandsPerStart: ["serve", "pair"], reinstallation: false, configurationRepeated: false }));
  await dialog.getByRole("button", { name: "Disconnect", exact: true }).click();
  await stop();
} finally {
  await browser.close();
  if (child && child.exitCode === null) {
    const exited = new Promise(resolve => child.once("exit", resolve));
    child.kill();
    await exited;
  }
  await rm(home, { recursive: true, force: true });
}
