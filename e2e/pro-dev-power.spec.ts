import { expect, test } from "@playwright/test";

test("discover and configure reusable development tasks", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Workflows", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Development workflows" });
  await dialog.getByText("Discover and configure development tasks").click();
  await dialog.getByRole("button", { name: "Edit tasks" }).click();
  await dialog.getByRole("textbox", { name: "runium.tasks.json" }).fill(JSON.stringify({
    version: 1, tasks: {
      Check: { workflow: { steps: [{ type: "diagnostics" }] } },
      Validate: { dependsOn: ["Check"], workflow: { steps: [{ type: "build" }] } },
    },
  }));
  await dialog.getByRole("button", { name: "Save tasks" }).click();
  await dialog.getByRole("combobox", { name: "Task", exact: true }).selectOption("task:Validate");
  await expect(dialog.getByText(/Order: Check → Validate/)).toBeVisible();
  await dialog.getByRole("button", { name: "Run task" }).click();
  await expect(dialog.locator("strong").filter({ hasText: "Validate · passed" })).toBeVisible({ timeout: 30000 });
  await expect(dialog.locator('section[aria-live="polite"]').getByText(/diagnostics · passed/)).toBeVisible();
  await dialog.getByRole("button", { name: "Close workflows" }).click();
  await page.getByRole("button", { name: "Workflows", exact: true }).click();
  await dialog.getByText("Recent workflow results").click();
  await expect(dialog.getByText("Validate · passed")).toBeVisible();
});

test("inspect architecture from the command palette", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.keyboard.press("Control+Shift+p");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("searchbox").fill("Inspect Source Architecture");
  await palette.getByText("Go: Inspect Source Architecture").click();
  const dialog = page.getByRole("dialog", { name: "Architecture inspection" });
  await expect(dialog.getByText(/source files analyzed/)).toBeVisible({ timeout: 30000 });
  await dialog.getByRole("button", { name: "dependents" }).click();
  await expect(dialog.getByRole("button", { name: "dependents" })).toHaveAttribute("aria-pressed", "true");
});

test("restore one file from local history", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  const command = async (label: string) => {
    await page.keyboard.press("Control+Shift+p");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await palette.getByRole("searchbox").fill(label);
    await palette.getByRole("option").filter({ hasText: label }).click();
  };
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>Before</h1>");
  await command("Save Snapshot");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("<h1>After</h1>");
  await command("Inspect Local File History");
  const dialog = page.getByRole("dialog", { name: "Local file history" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Snapshot|My Project|Project/ }).first().click();
  await dialog.getByRole("button", { name: "Restore this version" }).click();
  await expect(dialog).toBeHidden();
  await expect(editor).toContainText("Before");
});

test("stage and unstage individual Git hunks without changing the editor", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  const editor = page.locator(".cp-editor-pane .cm-content").first();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("first\nkeep\nlast\n");
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const git = page.getByRole("region", { name: "Local Git" });
  await git.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(git.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await git.getByRole("checkbox").all()) await checkbox.check();
  await git.getByRole("button", { name: "Stage selected", exact: true }).click();
  await git.getByText("Commit identity").click();
  await git.getByLabel("Author").fill("Test");
  await git.getByLabel("Email").fill("test@example.invalid");
  await git.getByLabel("Commit message").fill("Baseline");
  await git.getByRole("button", { name: "✓ Commit" }).click();
  await expect(git.getByText(/Committed [a-f0-9]{40}/)).toBeVisible();
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("FIRST\nkeep\nLAST\n");
  await git.getByRole("button", { name: "Refresh working tree" }).first().click();
  await git.getByRole("checkbox", { name: /index.html/ }).check();
  await git.getByRole("button", { name: "Review unstaged hunks" }).click();
  const review = git.getByRole("region", { name: "Git hunk review" });
  await expect(review.getByRole("checkbox")).toHaveCount(2);
  await review.getByRole("checkbox").first().check();
  await review.getByRole("button", { name: "Apply selected hunks" }).click();
  await expect(review).toBeHidden();
  await git.getByRole("button", { name: "Review staged hunks" }).click();
  await expect(review.getByRole("checkbox")).toHaveCount(1);
  await review.getByRole("checkbox").check();
  await review.getByRole("button", { name: "Apply selected hunks" }).click();
  await expect(review).toBeHidden();
  await expect(editor).toContainText("FIRST");
  await expect(editor).toContainText("LAST");
});
