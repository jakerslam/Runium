import { expect, test } from "@playwright/test";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

test("conversation navigation, drafts and sidebar layout survive view changes", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  const draft = page.getByRole("textbox", { name: "Message Runium" });
  await expect(page.getByText("Connect an AI to get started")).toBeVisible();
  await draft.fill("First task draft");
  await sidebar.locator(".rn-vibe-new-conversation").click();
  await expect(draft).toHaveValue("");
  await draft.fill("Second task draft");
  await sidebar.locator(".rn-vibe-new-conversation").click();
  await expect(draft).toHaveValue("");
  await sidebar.getByRole("button", { name: /^First task draft just now$/ }).click();
  await expect(draft).toHaveValue("First task draft");
  await sidebar.getByRole("searchbox", { name: "Search conversations" }).fill("Second task");
  await sidebar.getByRole("button", { name: /^Second task draft just now$/ }).click();
  await expect(draft).toHaveValue("Second task draft");
  await sidebar.getByRole("searchbox", { name: "Search conversations" }).fill("");
  const resize = sidebar.getByRole("separator", { name: "Resize conversation sidebar" });
  const initialWidth = Number(await resize.getAttribute("aria-valuenow"));
  await resize.focus();
  await resize.press("ArrowRight");
  await expect(resize).toHaveAttribute("aria-valuenow", String(initialWidth + 16));
  await sidebar.getByRole("button", { name: "Collapse conversation sidebar" }).click();
  await sidebar.getByRole("button", { name: "Expand conversation sidebar" }).click();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(resize).toHaveAttribute("aria-valuenow", String(initialWidth + 16));
});

test("review remains pending across view switches and preview stays mounted between panels", async ({ page }) => {
  const response = 'Proposed a new file. ' + JSON.stringify({ changes: [{ op: "write", path: "notes.txt", content: "Reviewed notes" }] });
  await installVibeProviderMock(page, route => route.fulfill({ status: 200, contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Create notes");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = page.getByTitle("Runium Preview");
  await expect(preview).toBeAttached();
  await page.getByRole("button", { name: "Changes (1)" }).click();
  await expect(preview).toBeAttached();
  await expect(preview).toBeHidden();
  await expect(page.getByRole("button", { name: "notes.txt", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("button", { name: "Changes (1)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "notes.txt", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByRole("button", { name: "Changes", exact: true })).toBeVisible();
});

test("an in-flight response survives switching development views", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await installVibeProviderMock(page, async route => {
    await gate;
    await route.fulfill({ contentType: "text/event-stream", body: vibeEventStream("Response after switching views.") });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Explain the project");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  release();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Response after switching views.");
});

test("copy a response and expand technical details without executing HTML", async ({ page }) => {
  const { connectVibe, installVibeProviderMock, vibeEventStream } = await import("./helpers/vibe");
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => {
      (window as Window & { copiedVibeText?: string }).copiedVibeText = text;
    } } });
  });
  const response = "Review complete.\n\n<details>\n<summary>Technical details</summary>\n\n**Tests passed**\n\n</details>";
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(response) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Review the project");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByText("Technical details", { exact: true }).click();
  await expect(page.getByText("Tests passed", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Copy message" }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { copiedVibeText?: string }).copiedVibeText)).toBe(response);
});
