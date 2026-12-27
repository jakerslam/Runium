import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { startLocalAi } from "../mcp/local-ai.mjs";

// Runs in a fresh browser context with the standard local pairing flow.
const output = "docs/quality/evidence/vibe-workflow-mastery/owner-session";
const ownerUrl = process.env.RUNIUM_DOGFOOD_URL;
const url = ownerUrl ?? "http://127.0.0.1:5173";
if (!["http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://localhost:5173", "http://localhost:5174"].includes(url)) throw new Error("Use an approved local companion origin.");
const server = ownerUrl ? null : spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5173", "--strictPort"], { stdio: "ignore" });
let companion, browser, code;
const record = { environment: url + ", isolated browser", model: "qwen3.5:4b", steps: [] };
try {
  for (let i = 0; i < 100; i++) {
    if (server && server.exitCode !== null) throw new Error("Vite could not start on port 5173.");
    try { if ((await fetch(url + "/workspace")).ok) break; } catch { /* Starting. */ }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  companion = await startLocalAi({ onReady: value => { code = value; } });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(20000);
  await page.goto(url + "/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "AI Connections", exact: true }).click();
  await page.getByRole("button", { name: "Back to connections" }).click();
  await page.getByRole("button", { name: /Local models/ }).click();
  await page.getByRole("button", { name: "Enter pairing code" }).click();
  await page.getByLabel("Pairing code", { exact: true }).fill(code);
  code = undefined;
  await page.getByRole("button", { name: "Connect to Ollama" }).click();
  await page.getByLabel("Installed local model").click();
  await page.getByRole("option", { name: /qwen3.5:4b/ }).click();
  await page.getByRole("button", { name: "Use local model" }).click();
  record.steps.push({ action: "Pair local model", outcome: "connected" });
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await page.getByRole("button", { name: "Attach context" }).click();
  await page.getByRole("button", { name: /Attach active file/ }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  for (const prompt of ["Explain the attached file in three short sentences. Do not edit.", "Suggest one small improvement to this file. Do not edit.", "Update the Counter heading in the attached HTML file to Counter Dashboard. Preserve the rest of the file."]) {
    const started = Date.now();
    await input.fill(prompt);
    await page.getByRole("button", { name: "Send message" }).click();
    await page.getByRole("button", { name: "Stop generation" }).waitFor({ state: "hidden", timeout: 180000 });
    const messages = await page.locator(".rn-vibe-message.is-assistant").allTextContents();
    record.steps.push({ action: prompt, elapsedMs: Date.now() - started, response: messages.at(-1) ?? "", alert: await page.getByRole("alert").allTextContents() });
    if (await page.getByRole("alert").count()) break;
  }
  const review = page.getByRole("button", { name: /Review changes/ });
  if (await review.count()) {
    await review.first().click();
    const diff = await page.locator('pre[aria-label^="Diff for "]').allTextContents();
    record.steps.push({ action: "Inspect proposal", outcome: "review opened", diff: diff.join("\n").slice(0, 12000) });
    const accept = page.getByRole("button", { name: "Accept all", exact: true });
    if (await accept.isEnabled()) {
      await accept.click();
      record.steps.push({ action: "Approve disposable project proposal", outcome: "accepted" });
      await page.getByRole("button", { name: "Source", exact: true }).click();
      const editor = page.getByRole("textbox", { name: /Code editor index.html/ });
      await editor.waitFor();
      const source = await editor.innerText();
      record.steps.push({ action: "Inspect applied source", headingPresent: /<h[1-6][^>]*>Counter Dashboard<\/h[1-6]>/i.test(source), source });
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      const preview = page.frameLocator('iframe[title="Runium Preview"]');
      await preview.locator("html").waitFor({ timeout: 30000 });
      record.steps.push({ action: "Inspect preview", title: await preview.locator("html").evaluate(element => element.ownerDocument.title) });
      await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
      const problems = page.locator('section[aria-label="Problems"]');
      await problems.waitFor();
      record.steps.push({ action: "Inspect diagnostics", text: (await problems.innerText()).slice(0, 2000) });
      await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
      record.steps.push({ action: "Return to conversation", messages: await page.locator(".rn-vibe-message.is-assistant").count() });
      await page.getByRole("button", { name: /Local · qwen3.5:4b/ }).click();
      await page.getByLabel("Installed local model").click();
      await page.getByRole("option", { name: /qwen2.5:0.5b/ }).click();
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await input.fill("Summarize the current change in one sentence. Do not edit.");
      await page.getByRole("button", { name: "Send message" }).click();
      await page.getByRole("button", { name: "Stop generation" }).waitFor({ state: "hidden", timeout: 180000 });
      record.steps.push({ action: "Switch model and continue", model: "qwen2.5:0.5b", response: (await page.locator(".rn-vibe-message.is-assistant").allTextContents()).at(-1), alert: await page.getByRole("alert").allTextContents() });
      await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
      await page.getByRole("button", { name: "History", exact: true }).click();
      const history = page.locator('section[aria-label="Project History"]');
      const checkpoint = history.locator("article").filter({ hasText: "Before Vibe Code changes" }).first();
      await checkpoint.locator(".cp-history-revision-menu > summary").click();
      await checkpoint.getByRole("button", { name: "Restore revision" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Restore revision" }).click();
      const restoredEditor = page.getByRole("textbox", { name: /Code editor index.html/ });
      await restoredEditor.waitFor();
      await expect(restoredEditor).toContainText("<h2>Counter</h2>", { timeout: 30000 });
      const restored = await restoredEditor.innerText();
      record.steps.push({ action: "Restore pre-change checkpoint", outcome: "confirmed in disposable browser project", originalHeadingPresent: /<h2>Counter<\/h2>/i.test(restored), changedHeadingPresent: /<h2>Counter Dashboard<\/h2>/i.test(restored) });
      await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    }
  }
  await mkdir(output, { recursive: true });
  await page.screenshot({ path: output + "/live-local-session.png" });
} catch (error) {
  record.error = error instanceof Error ? error.message.replace(/[a-f0-9]{64}/g, "[redacted]") : "Workflow failed";
  process.exitCode = 1;
} finally {
  await browser?.close();
  await companion?.close();
  server?.kill();
  await mkdir(output, { recursive: true });
  await writeFile(output + "/live-local-session.json", JSON.stringify(record, null, 2) + "\n");
  console.log(JSON.stringify(record));
}
