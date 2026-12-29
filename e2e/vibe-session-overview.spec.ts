import { expect, test } from "@playwright/test";

test("optional session overview resumes drafts and prepares a new conversation without sending", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  const composer = page.getByRole("textbox", { name: "Message Runium" });
  await composer.fill("First investigation");
  const sidebar = page.getByRole("complementary", { name: "Conversation sidebar" });
  await sidebar.getByRole("button", { name: "New conversation", exact: true }).first().click();
  await sidebar.getByRole("button", { name: "Session overview" }).click();
  const overview = page.getByRole("region", { name: "Session overview" });
  await expect(overview).toBeVisible();
  await overview.getByRole("button", { name: /First investigation/ }).click();
  await expect(composer).toHaveValue("First investigation");
  await sidebar.getByRole("button", { name: "Session overview" }).click();
  await overview.getByRole("textbox", { name: "New session draft" }).fill("Plan the next change");
  await overview.getByRole("button", { name: "New conversation" }).click();
  await expect(composer).toHaveValue("Plan the next change");
  await expect(page.locator(".rn-vibe-message")).toHaveCount(0);
});
