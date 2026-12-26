import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";
import { connectVibe, installVibeProviderMock, vibeEventStream } from "./helpers/vibe";

// Opt-in. Read only the named tracked source files from local repositories.
const projects = [
  { name: "psych map", path: "src/core.ts" },
  { name: "NamespaceAnalyzer", path: "server/analyze.ts" },
  { name: "Lyceum", path: "apps/lycium-web/src/utils/aiConnectionReadiness.ts" },
];

for (const project of projects) {
  test("review bounded source from " + project.name, async ({ page }) => {
    const root = process.env.RUNIUM_DOGFOOD_PROJECTS_ROOT;
    test.skip(!root, "Set RUNIUM_DOGFOOD_PROJECTS_ROOT to the parent of the named repositories.");
    const cwd = join(root!, project.name);
    const original = execFileSync("git", ["show", "HEAD:" + project.path], { cwd, encoding: "utf8", maxBuffer: 10_000_000 });
    const archive = execFileSync("git", ["archive", "--format=zip", "HEAD", project.path], { cwd, maxBuffer: 10_000_000 });
    const updated = "// Reviewed in Runium\n" + original;
    await installVibeProviderMock(page, (route, request) => {
      expect(JSON.stringify(request.messages)).toContain(project.path);
      return route.fulfill({ contentType: "text/event-stream", body: vibeEventStream(
        JSON.stringify({ changes: [{ op: "write", path: project.path, content: updated }] }),
      ) });
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/workspace");
    await page.getByRole("button", { name: "Project Options" }).click();
    await clickProjectSubmenuAction(page, "New project", "Web project");
    await acceptRuniumDialog(page, project.name + " review");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
    const explorer = page.getByRole("button", { name: "Explorer actions" });
    if (!await explorer.isVisible()) {
      const files = page.getByRole("button", { name: "Files", exact: true });
      if (await files.getAttribute("aria-pressed") !== "true") await files.click();
    }
    await expect(explorer).toBeVisible();
    await page.getByRole("button", { name: "Explorer actions" }).click();
    await page.getByRole("menuitem", { name: "Import ZIP", exact: true }).click();
    await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
      name: "source.zip", mimeType: "application/zip", buffer: archive,
    });
    const basename = project.path.split("/").at(-1)!;
    await expect(page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: basename, exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
    await connectVibe(page);
    await page.getByRole("button", { name: "Close AI Connections" }).click();
    await page.getByRole("button", { name: "Attach context" }).click();
    await page.getByRole("searchbox", { name: "Search project context" }).fill(project.path);
    await page.getByRole("checkbox", { name: project.path }).check();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByRole("textbox", { name: "Message Runium" }).fill("Review this source and add a review comment.");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.getByText("1 proposed change", { exact: true }).click();
    await expect(page.getByLabel("Diff for " + project.path)).toContainText("Reviewed in Runium");
    await page.getByRole("button", { name: "Accept", exact: true }).click();
    const source = page.getByRole("button", { name: "Source", exact: true });
    if (await source.getAttribute("aria-pressed") !== "true") await source.click();
    await page.getByRole("button", { name: basename, exact: true }).click();
    await expect(page.getByRole("textbox", { name: "Code editor " + project.path })).toContainText("Reviewed in Runium");
  });
}
