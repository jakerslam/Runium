import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.RUNIUM_SMOKE_URL ?? "https://jakerslam.github.io/Runium/";
const output = process.env.RUNIUM_SMOKE_OUTPUT ?? "/tmp/runium-vibe-deployment-smoke";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const results = { url: base, provider: "deterministic browser fixture", themes: [] };
const frame = value => "data: " + JSON.stringify(value) + "\n\n";
try {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.route("**/api/vibe", async route => {
      const request = route.request().postDataJSON();
      if (request.action === "models") return route.fulfill({ json: { models: [{ id: "qwen3-coder:480b", name: "qwen3-coder:480b" }] } });
      if (request.action === "test") return route.fulfill({ json: { tested: true, provider: request.provider, model: request.model } });
      if (request.action === "chat") return route.fulfill({ contentType: "text/event-stream", body:
        frame({ type: "text", text: "Proposed a new notes file. " + JSON.stringify({ changes: [{ op: "write", path: "notes.txt", content: "Reviewed notes" }] }) }) + frame({ type: "done" }) });
      return route.fulfill({ status: 400, json: { error: "Unexpected fixture action" } });
    });
    await page.goto(new URL("#/home/settings", base).href);
    await page.getByRole("button", { name: "Preferences", exact: true }).click();
    await page.getByLabel("Application appearance").selectOption(theme);
    await page.goto(new URL("#/workspace", base).href);
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await page.getByRole("button", { name: "AI Connections" }).click();
    await page.getByRole("button", { name: "Ollama Cloud" }).click();
    await page.getByLabel("API key", { exact: true }).fill("fixture-key-123");
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    await page.getByRole("button", { name: "Use model", exact: true }).waitFor();
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Create notes");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.getByText("1 proposed change", { exact: true }).click();
    await page.getByRole("button", { name: "Accept all", exact: true }).waitFor();
    await page.waitForFunction(() => (document.querySelector(".rn-vibe-workspace")?.getBoundingClientRect().width ?? 0) >= 300);
    await page.screenshot({ path: output + "/" + theme + "-proposed.png", animations: "disabled" });
    await page.getByRole("button", { name: "Accept all", exact: true }).click();
    await page.getByText("Applied all proposed changes", { exact: true }).waitFor();
    await page.screenshot({ path: output + "/" + theme + "-applied.png", animations: "disabled" });
    await page.getByRole("button", { name: "Source", exact: true }).click();
    await page.getByRole("button", { name: "notes.txt", exact: true }).first().click();
    const source = page.getByRole("textbox", { name: "Code editor notes.txt" });
    await source.waitFor();
    if (!(await source.innerText()).includes("Reviewed notes")) throw new Error("Applied source differs");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await page.getByRole("button", { name: "History", exact: true }).click();
    const checkpoint = page.locator('section[aria-label="Project History"] article').filter({ hasText: "Before Vibe Code changes" }).first();
    await checkpoint.locator(".cp-history-revision-menu > summary").click();
    await checkpoint.getByRole("button", { name: "Restore revision" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Restore revision" }).click();
    await page.getByRole("button", { name: "notes.txt", exact: true }).first().waitFor({ state: "hidden" });
    results.themes.push({ theme, proposalReviewed: true, appliedSourceVerified: true, checkpointRestored: true });
    await context.close();
  }
  results.outcome = "passed";
} catch (error) {
  results.outcome = "failed";
  results.error = String(error);
  process.exitCode = 1;
} finally {
  await writeFile(output + "/results.json", JSON.stringify(results, null, 2) + "\n");
  console.log(results);
  await browser.close();
}
