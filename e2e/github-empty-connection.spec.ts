import { expect, test } from "@playwright/test";

test("connects a reviewed local history to an empty GitHub repository without pushing", async ({ page }) => {
  await page.route("https://api.github.com/repos/example/empty**", route => {
    const url = new URL(route.request().url());
    const body = url.pathname.endsWith("/branches") || url.pathname.endsWith("/tags")
      ? [] : { private: true, permissions: { push: true } };
    return route.fulfill({ json: body });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("button", { name: "Stage selected", exact: true })).toBeVisible();
  const files = panel.getByRole("checkbox");
  for (const checkbox of await files.all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByLabel("Commit message").fill("Initial local commit");
  await panel.getByText("Commit identity").click();
  await panel.getByLabel("Author").fill("Test");
  await panel.getByLabel("Email").fill("test@example.invalid");
  await panel.getByRole("button", { name: "✓ Commit" }).click();
  await expect(panel.getByText(/Committed [a-f0-9]{40}/)).toBeVisible();
  const connect = page.getByRole("region", { name: "Connect empty GitHub repository" });
  await connect.getByLabel("Repository", { exact: true }).fill("example/empty");
  await connect.getByLabel("Write token").fill("test-token");
  await connect.getByRole("button", { name: "Connect empty repository" }).click();
  await expect(page.getByRole("dialog")).toContainText("example/empty (private)");
  await page.getByRole("dialog").getByRole("button", { name: "Connect repository" }).click();
  await expect(panel.getByRole("region", { name: "GitHub repository" })).toContainText("example/empty");
  await expect(panel.getByText("Repository connected. Review and push when ready.")).toBeVisible();
});
