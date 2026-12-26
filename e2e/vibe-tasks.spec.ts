import { expect, test } from "@playwright/test";

test("tasks retain independent threads and drafts after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await sidebar.getByRole("button", { name: "New task" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Import improvements");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Validate imports without losing files");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(() => page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem("runium:coordination:local:v1") ?? "{}") as { tasks?: { title: string; description: string }[] };
    return store.tasks?.find(task => task.title === "Import improvements")?.description;
  })).toBe("Validate imports without losing files");
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Implementation draft");
  await sidebar.getByRole("button", { name: "New thread" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Review");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Review draft");
  await sidebar.getByRole("button", { name: "Implementation", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Implementation draft");
  await sidebar.getByRole("button", { name: "Review", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Review draft");
  await page.reload();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Review draft");
  await sidebar.getByRole("button", { name: "Import improvements", exact: true }).click();
  await expect(sidebar.getByRole("button", { name: "Implementation", exact: true })).toBeHidden();
  await sidebar.getByRole("button", { name: "Import improvements", exact: true }).click();
  await sidebar.getByRole("button", { name: "Implementation", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Implementation draft");
});

test("shared findings carry provenance only after explicit sharing", async ({ page }) => {
  const { connectVibe, installVibeProviderMock, vibeEventStream } = await import("./helpers/vibe");
  const requests: string[] = [];
  await installVibeProviderMock(page, (route, request) => {
    requests.push(JSON.stringify(request.messages));
    return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream("The import parser preserves filenames.") });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await sidebar.getByRole("button", { name: "New task" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Import review");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Preserve filenames");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const composer = page.getByRole("textbox", { name: "Message Runium" });
  await composer.fill("Inspect imports");
  await page.getByRole("button", { name: "Send message" }).click();
  await page.getByRole("button", { name: "Share with task" }).click();
  await sidebar.getByRole("button", { name: "New thread" }).click();
  await page.getByRole("textbox", { name: "Value" }).fill("Review");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await composer.fill("Review independently");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toContain("Shared finding from Implementation");
  expect(requests[1]).toContain("The import parser preserves filenames.");
  expect(requests[1]).not.toContain("Inspect imports");
});

test("provider model selections stay with each conversation", async ({ page }) => {
  const { connectVibe, chooseVibeModel, installVibeProviderMock } = await import("./helpers/vibe");
  await installVibeProviderMock(page);
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await chooseVibeModel(page, "qwen3.5:397b");
  await page.getByRole("textbox", { name: "Message Runium" }).fill("First draft");
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await sidebar.locator(".rn-vibe-new-conversation").click();
  await chooseVibeModel(page, "qwen3-coder:480b");
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Second draft");
  await sidebar.getByRole("button", { name: /^First draft/ }).click();
  await expect(page.getByRole("combobox", { name: "Model" })).toContainText("qwen3.5:397b");
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("First draft");
  await sidebar.getByRole("button", { name: /^Second draft/ }).click();
  await expect(page.getByRole("combobox", { name: "Model" })).toContainText("qwen3-coder:480b");
});

test("switching threads preserves the running response and its review", async ({ page }) => {
  const { connectVibe, installVibeProviderMock, vibeEventStream } = await import("./helpers/vibe");
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await installVibeProviderMock(page, async route => {
    await gate;
    await route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(
      'Proposed note. ' + JSON.stringify({ changes: [{ op: "write", path: "note.txt", content: "Reviewed note" }] }),
    ) });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Create a note");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await sidebar.locator(".rn-vibe-new-conversation").click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Independent draft");
  await expect(page.getByText("Another conversation is generating.")).toBeVisible();
  await page.getByRole("button", { name: "View response" }).click();
  await expect(page.getByRole("button", { name: "Stop generation" })).toBeVisible();
  await expect(page.getByLabel("Conversation", { exact: true }).getByText("Create a note", { exact: true })).toBeVisible();
  await sidebar.getByRole("button", { name: /^Independent draft/ }).click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Independent draft");
  release();
  await expect(page.getByText("Another conversation is generating.")).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toHaveValue("Independent draft");
  await expect(page.getByText("1 proposed change", { exact: true })).toBeHidden();
  await sidebar.getByRole("button", { name: /^Create a note/ }).click();
  await expect(page.getByText("1 proposed change", { exact: true })).toBeVisible();
  await expect(page.locator(".rn-vibe-message.is-assistant")).toContainText("Proposed note.");
});

test("formatted responses open referenced project locations in Source", async ({ page }) => {
  const { connectVibe, installVibeProviderMock, vibeEventStream } = await import("./helpers/vibe");
  await installVibeProviderMock(page, route => route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(
    "## Review\n\n| File | Status |\n| --- | --- |\n| Source | Ready |\n\n1. Inspect `index.html:2:3`.",
  ) }));
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await connectVibe(page);
  await page.getByRole("button", { name: "Close AI Connections" }).click();
  await page.getByRole("textbox", { name: "Message Runium" }).fill("Review the source");
  await page.getByRole("button", { name: "Send message" }).click();
  const conversation = page.getByLabel("Conversation", { exact: true });
  await expect(conversation.getByRole("table")).toBeVisible();
  await expect(conversation.getByRole("list")).toBeVisible();
  await conversation.getByRole("button", { name: "index.html:2:3" }).click();
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).toBeFocused();
  await expect(page.locator(".rn-vibe-source .cm-activeLine")).toHaveCount(1);
});

test("Changes shows preexisting Git edits separately from agent proposals", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const git = page.getByRole("region", { name: "Local Git" });
  await git.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(git.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await git.getByRole("checkbox").all()) await checkbox.check();
  await git.getByRole("button", { name: "Stage selected", exact: true }).click();
  await git.getByLabel("Commit message").fill("Baseline");
  await git.getByText("Commit identity").click();
  await git.getByLabel("Author").fill("Test");
  await git.getByLabel("Email").fill("test@example.invalid");
  await git.getByRole("button", { name: "✓ Commit" }).click();
  await expect(git.getByText(/Committed [a-f0-9]{40}/)).toBeVisible();
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Source", exact: true }).click();
  const editor = page.locator(".rn-vibe-source .cm-content").first();
  await editor.click();
  await editor.press("ControlOrMeta+End");
  await page.keyboard.insertText("\n<!-- user edit -->");
  await page.getByRole("button", { name: "Changes", exact: true }).click();
  const working = page.getByRole("region", { name: "Git working changes" });
  await expect(working.getByText(/modified/)).toBeVisible({ timeout: 20000 });
  await working.getByRole("button", { name: /modified/ }).first().click();
  await expect(working.locator("pre")).toContainText("user edit");
  await expect(page.getByText("No pending changes", { exact: true })).toBeVisible();
});
