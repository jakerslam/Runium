import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock } from "./helpers/vibe";

test("stopping a stream preserves searchable partial text", async ({ page }) => {
  await installVibeProviderMock(page);
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      let action = "";
      try { action = JSON.parse(String(init?.body ?? "{}" )).action; } catch { /* Pass through. */ }
      if (String(input) !== "/api/vibe" || action !== "chat") return original(input, init);
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"type":"text","text":"Tokenizer investigation in progress."}\n\n'));
        init?.signal?.addEventListener("abort", () => controller.error(new DOMException("Aborted", "AbortError")), { once: true });
      } }), { headers: { "Content-Type": "text/event-stream" } });
    };
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Inspect parsing");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Tokenizer investigation in progress.")).toBeVisible();
  await page.getByRole("button", { name: "Stop generation" }).click();
  await expect(page.getByText("The previous response was interrupted.", { exact: false })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search conversations" }).fill("Tokenizer investigation");
  await expect(page.getByRole("complementary", { name: "Conversation sidebar" }).getByText("Inspect parsing")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByText("Tokenizer investigation in progress.")).toBeVisible();
});
