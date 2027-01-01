import { expect, test, type Page } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("source handoff preserves a draft and blocks stale context", async ({ page }) => {
  let chats = 0;
  await installVibeProviderMock(page, route => { chats++; return route.abort(); });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.getByRole("textbox", { name: /Code editor index.html/ });
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await editor.press("Shift+F10");
  await page.getByText("Ask Vibe Code", { exact: true }).click();
  const context = page.getByLabel("Attached engineering context");
  await expect(context).toContainText("selection · index.html");
  const input = page.getByRole("textbox", { name: "Message Runium" });
  await input.fill("Review this selection");
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await editor.click();
  await editor.press("End");
  await editor.press("Enter");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(input).toHaveValue("Review this selection");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert")).toContainText("Attached source has changed");
  expect(chats).toBe(0);
  await context.getByRole("button", { name: "Remove context" }).click();
  await expect(context).toHaveCount(0);
});

async function attachTestResult(page: Page) {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Tests", exact: true }).click();
  await page.getByRole("button", { name: "Create test file" }).click();
  const editor = page.getByRole("textbox", { name: /Code editor example.test.ts/ });
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText('test("counter stays positive", () => { expect(1).toBe(1); });');
  if (!await page.getByRole("button", { name: "Run tests", exact: true }).isVisible()) {
    await page.getByRole("button", { name: "Tests", exact: true }).click();
  }
  await page.getByRole("button", { name: "Run tests", exact: true }).click();
  await expect(page.getByText("1 passed · 0 failed")).toBeVisible({ timeout: 30000 });
  await page.getByRole("button", { name: "Share result with Vibe Code" }).click();
  await expect(page.getByLabel("Attached engineering context")).toContainText(/Passed · .*counter stays positive/);
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
}

test("executed test results remain attached to the conversation", async ({ page }) => {
  await installVibeProviderMock(page, route => route.fulfill({ status: 200, contentType: "text/event-stream", body: vibeEventStream("The test passed.") }));
  await attachTestResult(page);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Attached verification and context")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByText("Attached verification and context")).toBeVisible();
});

test("submitted test evidence is saved before a pending response can be interrupted", async ({ page }) => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await installVibeProviderMock(page, async route => {
    await pending;
    await route.abort().catch(() => {});
  });
  try {
    await attachTestResult(page);
    // Capture the actual stored record at the first visible submitted evidence,
    // not after the delayed streaming checkpoint has had time to run.
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (![...document.querySelectorAll("summary")].some(node => node.textContent === "Attached verification and context")) return;
        const histories = Object.keys(localStorage).filter(key => key.startsWith("runium:vibe:thread:v2:"));
        document.body.dataset.submittedEvidencePersisted = String(histories.some(key =>
          JSON.parse(localStorage.getItem(key) ?? "{}").active?.messages?.some((message: { contextEvidence?: { kind?: string }[] }) =>
            message.contextEvidence?.some(ref => ref.kind === "test"))));
        observer.disconnect();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Attached verification and context")).toBeVisible();
    expect(await page.locator("body").getAttribute("data-submitted-evidence-persisted")).toBe("true");
    await page.reload();
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await expect(page.getByText("Attached verification and context")).toBeVisible();
  } finally { finish(); }
});

test("a failed conversation save keeps the draft and does not send a provider request", async ({ page }) => {
  let requests = 0;
  await installVibeProviderMock(page, route => { requests++; return route.abort(); });
  await attachTestResult(page);
  const draft = page.getByRole("textbox", { name: "Message Runium" });
  const original = await draft.inputValue();
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("runium:vibe:thread:v2:")) throw new DOMException("Fixture storage full", "QuotaExceededError");
      return set.call(this, key, value);
    };
  });
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("alert")).toContainText("Your message has not been sent");
  await expect(draft).toHaveValue(original);
  await expect(page.getByLabel("Attached engineering context")).toContainText(/Passed · .*counter stays positive/);
  expect(requests).toBe(0);
});
