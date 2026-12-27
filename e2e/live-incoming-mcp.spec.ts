import { expect, test } from "@playwright/test";

// Opt in to external network access. Uses only public repository names.
test("DeepWiki live connection recovers from a repository lookup error", async ({ page }) => {
  test.skip(process.env.RUNIUM_LIVE_MCP !== "1", "Requires public DeepWiki network access.");
  test.setTimeout(120000);
  await page.goto("/workspace?connect=tools");
  const dialog = page.locator("dialog.rn-ai-connections");
  await dialog.getByRole("button", { name: /Custom MCP server/ }).click();
  await dialog.getByLabel("Server URL").fill("https://mcp.deepwiki.com/mcp");
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(dialog.getByText("Server connected.")).toBeVisible({ timeout: 35000 });
  await expect(dialog.getByText(/Connected · 3 tools/)).toBeVisible();
  await dialog.getByText("Available tools").click();
  await dialog.getByRole("button", { name: "read_wiki_structure" }).click();
  const run = async (repoName: string) => {
    await dialog.getByLabel("Arguments (JSON)").fill(JSON.stringify({ repoName }));
    await dialog.getByRole("button", { name: "Review tool call" }).click();
    await dialog.getByRole("button", { name: "Approve and run" }).click();
  };
  await run("jakerslam/runium-dogfood-nonexistent-repository");
  await expect(dialog.getByText(/The server reported a tool error/)).toBeVisible({ timeout: 45000 });
  await expect(dialog.getByRole("button", { name: "Add result to Vibe draft" })).toBeHidden();
  await run("facebook/react");
  await expect(dialog.getByRole("button", { name: "Add result to Vibe draft" })).toBeVisible({ timeout: 45000 });
  await dialog.getByRole("button", { name: "Disconnect" }).click();
  await expect(dialog.getByText("Connected tools")).toBeHidden();
});
