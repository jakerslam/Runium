// Opt-in live local inference. Requires a running Ollama and a Runium dev server.
import { chromium, expect } from "@playwright/test";
import { spawn } from "node:child_process";

const origin = process.env.RUNIUM_DOGFOOD_ORIGIN || "http://127.0.0.1:5173";
const model = process.env.RUNIUM_DOGFOOD_MODEL || "qwen2.5:0.5b";
const bridge = spawn(process.execPath, ["mcp/companion.mjs", "local-ai"], {
  env: { ...process.env, RUNIUM_MCP_ORIGINS: origin }, stdio: ["ignore", "pipe", "pipe"],
});
let browser;
try {
  const code = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(Error("Local bridge did not start.")), 10000);
    bridge.stdout.on("data", chunk => {
      output += chunk;
      const match = output.match(/Pairing code: ([a-f0-9]{64})/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    bridge.once("exit", () => { clearTimeout(timer); reject(Error("Local bridge exited.")); });
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(origin + "/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections" }).click();
  await page.getByRole("tab", { name: "Local AI" }).click();
  await page.getByLabel("Local AI pairing code").fill(code);
  await page.getByRole("button", { name: "Connect to Ollama" }).click();
  const select = page.getByRole("combobox", { name: "Installed local model" });
  await expect(select).toBeVisible({ timeout: 60000 });
  await select.click();
  await page.getByRole("option", { name: new RegExp("^" + model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
  await page.getByRole("button", { name: "Use local model" }).click();
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "New task" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Local inference verification");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Inspect the example source.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("button", { name: /Attach active file/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Explain the attached file in one short sentence. Do not edit it.");
  const start = performance.now();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText(/\S{3}/, { timeout: 180000 });
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeHidden({ timeout: 180000 });
  console.log(JSON.stringify({ result: "live response received", model, elapsedMs: Math.round(performance.now() - start) }));
  if (process.env.RUNIUM_DOGFOOD_EDIT === "1") {
    await page.getByRole("button", { name: "New conversation", exact: true }).first().click();
    await page.getByRole("button", { name: "Attach context" }).click();
    await page.getByRole("button", { name: /Attach active file/ }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Add the HTML comment <!-- reviewed --> to the attached file. Return the complete updated file in the requested changes JSON.");
    await page.getByRole("button", { name: "Send message" }).click({ timeout: 10000 });
    await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(1, { timeout: 180000 });
    await expect(page.getByRole("button", { name: "Stop generation" })).toBeHidden({ timeout: 180000 });
    const review = page.getByText("1 proposed change", { exact: true });
    if (!await review.isVisible()) {
      const alerts = await page.getByRole("alert").allTextContents();
      throw Error("Live model did not produce a single reviewable proposal. Alerts: " + alerts.join("; "));
    }
    await review.click();
    const accept = page.getByRole("button", { name: "Accept", exact: true });
    await expect(page.locator(".rn-vibe-changes pre")).toContainText("reviewed");
    await accept.click();
    await expect(accept).toBeHidden();
    const source = page.getByRole("button", { name: "Source", exact: true });
    if (await source.getAttribute("aria-pressed") !== "true") await source.click();
    await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toContainText("reviewed");
    console.log(JSON.stringify({ result: "reviewed proposal applied to isolated browser project", model }));
  }
} finally {
  await browser?.close();
  bridge.kill();
}
