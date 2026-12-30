import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

test("public GitHub import exposes repository actions in Source Control", async ({ page }) => {
  test.skip(!process.env.RUNIUM_LIVE_GITHUB, "Requires access to public GitHub Git transport");
  test.setTimeout(90_000);
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("heading", { name: "Your workspace" })).toBeVisible();
  const evidence = process.env.RUNIUM_GITHUB_EVIDENCE_DIR;
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: join(evidence, "github-home-entry.png") });
  }
  await page.getByRole("button", { name: "Import from GitHub" }).click();
  await expect(page.getByRole("heading", { name: "Import from GitHub" })).toBeVisible();
  if (evidence) await page.screenshot({ path: join(evidence, "github-import-form.png") });
  await page.getByLabel("Repository URL").fill("https://github.com/octocat/Hello-World");
  await page.getByRole("button", { name: "Import repository" }).click();
  await expect(page).toHaveURL(/#\/studio\//, { timeout: 60_000 });
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const repository = page.getByRole("region", { name: "GitHub repository" });
  await expect(repository).toContainText("octocat/Hello-World");
  await expect(repository.getByRole("link", { name: "Open on GitHub" })).toHaveAttribute("href", "https://github.com/octocat/Hello-World");
  await expect(repository.getByText(/Cached:|Remote status unknown/)).toBeVisible();
  if (evidence) {
    await page.screenshot({ path: join(evidence, "github-repository-actions.png") });
  }
  await repository.getByRole("button", { name: "Push", exact: true }).click();
  await expect(page.getByLabel("GitHub token")).toBeFocused();
});
