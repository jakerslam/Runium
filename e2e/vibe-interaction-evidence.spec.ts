import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock } from "./helpers/vibe";

// A deterministic provider stream. Only the provider transport is replaced.
test("Vibe conversation lifecycle evidence", async ({ page }) => {
  const directory = process.env.RUNIUM_VIBE_EVIDENCE;
  test.skip(!directory, "Set RUNIUM_VIBE_EVIDENCE to an output directory.");
  test.setTimeout(120_000);
  await mkdir(directory!, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await installVibeProviderMock(page);
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      let body: { action?: string } = {};
      try { body = JSON.parse(String(init?.body ?? "{}")); } catch { /* Pass through. */ }
      if (String(input) !== "/api/vibe" || body.action !== "chat") return original(input, init);
      const encoder = new TextEncoder();
      const frame = (value: unknown) => encoder.encode("data: " + JSON.stringify(value) + "\n\n");
      return new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(frame({ type: "text", text: "I will update the counter status." }));
          (window as Window & { finishVibeFixture?: () => void }).finishVibeFixture = () => {
            controller.enqueue(frame({ type: "text", text: "\n\n" + JSON.stringify({ changes: [
              { op: "write", path: "counterStatus.js", content: "export const status = n => n > 0 ? 'positive' : 'other';\n" },
              { op: "write", path: "notes.txt", content: "Counter status updated.\n" },
            ] }) }));
            controller.enqueue(frame({ type: "done" }));
            controller.close();
          };
        },
      }), { headers: { "Content-Type": "text/event-stream" } });
    };
  });
  const shot = async (name: string) => page.screenshot({ path: directory + "/" + name + ".png" });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await input.fill("Update the counter status");
  const started = Date.now();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("I will update the counter status.", { exact: true })).toBeVisible();
  console.log("Fixture first text visible after " + (Date.now() - started) + " ms including browser automation");
  await shot("streaming");
  await page.evaluate(() => (window as Window & { finishVibeFixture?: () => void }).finishVibeFixture?.());
  await expect(page.getByText("2 proposed changes", { exact: true })).toBeVisible();
  await shot("proposed");
  await page.getByText("Changes awaiting review", { exact: true }).click();
  await shot("expanded-activity");
  await page.getByText("2 proposed changes", { exact: true }).click();
  await page.getByRole("button", { name: "Accept all", exact: true }).click();
  await expect(page.getByText("Applied all proposed changes", { exact: true })).toBeVisible();
  await expect(page.getByText("Changes reviewed", { exact: true })).toBeVisible();
  await expect(page.getByText("Changes awaiting review", { exact: true })).toHaveCount(0);
  await shot("applied");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByText("I will update the counter status.", { exact: true })).toBeVisible();
  await shot("restored");
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await sidebar.getByRole("button", { name: "New task" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Counter improvements");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Improve status reporting");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await shot("task-sidebar");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("narrow");
});
