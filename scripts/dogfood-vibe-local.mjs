// Opt-in live local inference. Requires a running Ollama and a Runium dev server.
import { chromium, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import ts from "typescript";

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
  const sourcePath = process.env.RUNIUM_DOGFOOD_RUNIUM_SOURCE === "1" ? "src/components/Utilities/VibeMessageActions.tsx" : "index.html";
  if (sourcePath !== "index.html") {
    const archive = execFileSync("git", ["archive", "--format=zip", "HEAD", sourcePath]);
    await page.getByRole("button", { name: "Project Options" }).click();
    const submenu = page.getByRole("region", { name: "Project options" }).locator(".rn-project-submenu").filter({ hasText: "New project" });
    await submenu.locator("summary").click();
    await submenu.getByRole("button", { name: "Web project", exact: true }).click();
    await page.getByRole("textbox", { name: "Value" }).fill("Isolated Runium source review");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const explorer = page.getByRole("button", { name: "Explorer actions" });
    if (!await explorer.isVisible()) {
      const files = page.getByRole("button", { name: "Files", exact: true });
      if (await files.getAttribute("aria-pressed") !== "true") await files.click();
    }
    await explorer.click();
    await page.getByRole("menuitem", { name: "Import ZIP", exact: true }).click();
    await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
      name: "runium-source.zip", mimeType: "application/zip", buffer: archive,
    });
    await page.getByRole("button", { name: "VibeMessageActions.tsx", exact: true }).click();
  }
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
    await page.getByRole("textbox", { name: "Message Runium" }).fill(sourcePath === "index.html" ? "Add the HTML comment <!-- reviewed --> to the attached file. Return the complete updated file in the requested changes JSON." :
      "Add a single // reviewed comment at the beginning of the attached file. Preserve behavior and all code. Formatting changes are acceptable.");
    await page.getByRole("button", { name: "Send message" }).click({ timeout: 10000 });
    await expect(page.locator(".rn-vibe-message.is-assistant")).toHaveCount(1, { timeout: 180000 });
    await expect.poll(async () => {
      if (await page.getByText("1 proposed change", { exact: true }).isVisible()) return "review";
      if (await page.getByRole("alert").isVisible()) return "error";
      return "pending";
    }, { timeout: 180000 }).not.toBe("pending");
    const review = page.getByText("1 proposed change", { exact: true });
    if (!await review.isVisible()) {
      const alerts = await page.getByRole("alert").allTextContents();
      const response = await page.locator(".rn-vibe-message.is-assistant").last().textContent().catch(() => "");
      throw Error("Live model did not produce a single reviewable proposal. Alerts: " + alerts.join("; ") +
        (process.env.RUNIUM_DOGFOOD_DEBUG === "1" ? " Response: " + (response ?? "").slice(0, 600) : ""));
    }
    await review.click();
    const accept = page.getByRole("button", { name: "Accept", exact: true });
    await expect(page.locator(".rn-vibe-changes pre")).toContainText("reviewed");
    await accept.click();
    await expect(accept).toBeHidden();
    const source = page.getByRole("button", { name: "Source", exact: true });
    if (await source.getAttribute("aria-pressed") !== "true") await source.click();
    const editor = page.getByRole("textbox", { name: "Code editor " + sourcePath });
    await expect(editor).toContainText("reviewed");
    if (sourcePath !== "index.html") {
      await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
      await editor.click();
      await editor.press("ControlOrMeta+a");
      await editor.press("ControlOrMeta+c");
      const actual = await page.evaluate(() => navigator.clipboard.readText());
      const original = execFileSync("git", ["show", "HEAD:" + sourcePath], { encoding: "utf8" });
      const withoutComment = actual.replace(/^\/\/ reviewed\r?\n/, "");
      const printer = ts.createPrinter({ removeComments: true });
      const print = (source) => printer.printFile(ts.createSourceFile("source.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
      if (withoutComment === actual || print(withoutComment) !== print(original)) {
        throw Error("The live edit changed code beyond the requested comment and formatting.");
      }
    }
    console.log(JSON.stringify({ result: "reviewed proposal applied to isolated browser project", model }));
  }
} finally {
  await browser?.close();
  bridge.kill();
}
