// Run only against the disposable companion started by this script.
import { chromium, firefox, webkit } from "@playwright/test";
import { createServer } from "node:http";
import { createServer as createSocket } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

const home = await mkdtemp(join(tmpdir(), "runium-browser-matrix-"));
const socket = createSocket();
await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const site = createServer((_, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end("<!doctype html><title>Runium local connectivity test</title>"); });
await new Promise(resolve => site.listen(0, "127.0.0.1", resolve));
const local = "http://127.0.0.1:" + site.address().port;
const deployed = "https://runium.vercel.app";
const child = spawn(process.execPath, ["mcp/companion.mjs", "serve"], {
  env: { ...process.env, HOME: home, RUNIUM_MCP_PORT: String(port), RUNIUM_MCP_ORIGINS: local },
  stdio: ["ignore", "ignore", "pipe"]
});
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Companion startup timed out")), 10000);
    child.stderr.on("data", chunk => { if (String(chunk).includes("listening")) { clearTimeout(timer); resolve(); } });
    child.once("exit", () => { clearTimeout(timer); reject(Error("Companion exited")); });
  });
  const results = [];
  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    const browser = await engine.launch();
    try {
      let pass = 0;
      for (const origin of (name === "chromium" ? [local, deployed, deployed] : [local, deployed])) {
        const context = await browser.newContext();
        const page = await context.newPage();
        let permission = "default";
        if (name === "chromium" && pass === 2) {
          try {
            const cdp = await context.newCDPSession(page);
            const { targetInfo } = await cdp.send("Target.getTargetInfo");
            await cdp.send("Browser.setPermission", { permission: { name: "loopback-network" }, setting: "granted", origin: deployed, browserContextId: targetInfo.browserContextId });
            permission = "granted via browser test";
          } catch { permission = "grant unsupported"; }
        }
        pass++;
        const diagnostics = [];
        page.on("console", msg => {
          if (msg.type() === "error" && /local network|permission|mixed content|cors|content security|access control/i.test(msg.text()))
            diagnostics.push(msg.text().replace(/https?:\/\/[^\s'"]+/g, "<origin>").slice(0, 250));
        });
        try {
          await page.goto(origin, { timeout: 25000, waitUntil: "domcontentloaded" });
          const result = await page.evaluate(async port => {
            try {
              const r = await fetch("http://127.0.0.1:" + port + "/discover", {
                method: "POST", headers: { "content-type": "application/json" }, body: "{}",
                signal: AbortSignal.timeout(8000)
              });
              const data = await r.json();
              return { status: r.status, service: data.service, protocol: data.protocolVersion };
            } catch (error) { return { error: error.name + ": " + error.message }; }
          }, port);
          results.push({ browser: name, version: browser.version(), origin: origin === local ? "local HTTP" : "deployed HTTPS", permission, ...result, ...(diagnostics.length ? { diagnostics: diagnostics.slice(0, 2) } : {}) });
        } catch (error) { results.push({ browser: name, origin, error: String(error).split("\n")[0] }); }
        finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  child.kill();
  await new Promise(resolve => site.close(resolve));
  await rm(home, { recursive: true, force: true });
}
