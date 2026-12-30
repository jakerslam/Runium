import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("reload releases the workspace and permits fresh pairing without restarting", async ({ page, baseURL }) => {
  const home = await mkdtemp(join(tmpdir(), "runium-reconnect-"));
  const listener = createServer();
  await new Promise<void>(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = (listener.address() as { port: number }).port;
  await new Promise<void>(resolve => listener.close(() => resolve()));
  const origin = new URL(baseURL!).origin;
  const child = spawn(process.execPath, ["mcp/companion.mjs", "serve"], {
    env: { ...process.env, HOME: home, RUNIUM_MCP_PORT: String(port), RUNIUM_MCP_ORIGINS: origin },
    stdio: ["ignore", "ignore", "pipe"]
  });
  const session = async () => JSON.parse(await readFile(join(home, ".runium-mcp", "session.json"), "utf8")) as { code: string };
  const connect = async (code: string) => {
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "AI Connections" }).click();
    await page.getByRole("button", { name: /External coding agents/ }).click();
    await page.getByRole("button", { name: "Codex" }).click();
    await page.getByText("Connection settings", { exact: true }).click();
    await page.getByLabel("Loopback port").fill(String(port));
    const input = page.getByLabel("Pairing code", { exact: true });
    if (!(await input.isVisible())) await page.getByText("Use a pairing code instead", { exact: true }).click();
    await input.fill(code);
    await page.getByRole("button", { name: "Review workspace access" }).click();
    const response = page.waitForResponse(r => r.url().endsWith("/pair") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Authorize workspace" }).click();
    const token = (await (await response).json()).token as string;
    await page.getByText("Workspace paired", { exact: true }).waitFor();
    return token;
  };
  try {
    let code = "";
    await expect.poll(async () => {
      try { code = (await session()).code; } catch {}
      return Boolean(code);
    }).toBe(true);
    await page.goto("/");
    await dismissHomeInvitation(page);
    await page.getByRole("button", { name: "Create project", exact: true }).click();
    await page.getByLabel("Project name").fill("Disposable reconnect test");
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page).toHaveURL(/#\/studio\//);
    const token = await connect(code);
    const reloadStarted = Date.now();
    await page.reload();
    await dismissHomeInvitation(page);
    await expect.poll(async () => (await session()).code).not.toBe("");
    const releasedAfterMs = Date.now() - reloadStarted;
    const fresh = (await session()).code;
    expect(fresh).not.toBe(code);
    const old = await fetch("http://127.0.0.1:" + port + "/poll", {
      method: "POST", headers: { "content-type": "application/json", Origin: origin, Authorization: "Bearer " + token }, body: "{}"
    });
    expect(old.status).toBe(403);
    await connect(fresh);
    console.log("COMPANION_RECONNECT_REPLAY", JSON.stringify({ releasedAfterMs, reconnectedAfterMs: Date.now() - reloadStarted }));
  } finally {
    child.kill();
    await new Promise<void>(resolve => child.exitCode !== null ? resolve() : child.once("exit", () => resolve()));
    await rm(home, { recursive: true, force: true });
  }
});
