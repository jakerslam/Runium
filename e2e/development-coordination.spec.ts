import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";

test("Development Coordination: local task board, overlap detection, Advanced toggle, and reload persistence", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);

  await page.getByRole("button", { name: "Development", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Development", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await expect(page.getByText(/Local-only mode/i)).toBeVisible();

  const createTask = async (title: string, assignee: string, scopeFiles: string) => {
    await page.getByRole("button", { name: "New task", exact: true }).click();
    await page.getByPlaceholder("Fix editor focus after Escape").fill(title);
    await page.getByPlaceholder("Codex, Gemini, or name").fill(assignee);
    await page.getByPlaceholder("src/App.tsx, api/vibe.ts").fill(scopeFiles);
    await page.getByRole("button", { name: "Create task", exact: true }).click();
  };

  await createTask("Command registry integration", "Codex", "src/components/Utilities/CodeStudioWorkspace.tsx");
  await createTask("Automatic formatting polish", "Gemini", "src/components/Utilities/CodeStudioWorkspace.tsx");

  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: /^List/ }).click();
  await page.getByRole("button", { name: /^Board/ }).click();
  const board = page.getByLabel("Task board");
  await expect(board.getByRole("button", { name: /Command registry integration/ })).toBeVisible();
  await expect(board.getByRole("button", { name: /Automatic formatting polish/ })).toBeVisible();

  // Open task detail drawer and update status
  await board.getByRole("button", { name: /Command registry integration/ }).click();
  const detail = page.getByRole("complementary", { name: "Task details" });
  await expect(detail).toBeVisible();
  await detail.getByLabel("Task status").selectOption("in_progress");

  // Toggle Advanced view and verify Overlaps & Hotspots tab
  await page.getByLabel("Advanced").check();
  await page.getByRole("button", { name: "Overlaps & Hotspots", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Detected Scope Overlaps" })).toBeVisible();
  await expect(page.getByText("src/components/Utilities/CodeStudioWorkspace.tsx").first()).toBeVisible();

  await page.screenshot({ path: "docs/quality/evidence/development-coordination/coordination-local-1440.png" });

  // Reload and confirm local persistence
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(page.getByLabel("Task board").getByRole("button", { name: /Command registry integration/ })).toBeVisible();
});
