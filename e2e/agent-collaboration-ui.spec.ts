import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";
import { acceptRuniumDialog } from "./helpers/runiumSelect";

test("project controls remain accessible beside agents at narrow widths", async ({ page }) => {
  for (const width of [320, 390, 441, 701, 1000, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/workspace");
    const options = page.getByRole("button", { name: "Project Options" });
    await options.click();
    await expect(options).toHaveAttribute("aria-expanded", "true");
    await options.click();
    await page.getByRole("button", { name: "Agents", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Project agents" })).toBeVisible();
    await page.getByRole("button", { name: "Close project agents" }).click();
  }
});

test("an owner can associate an agent, save an instruction and manage access", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await clickProjectSubmenuAction(page, "New project", "Web project");
  await acceptRuniumDialog(page, "Agent collaboration fixture");
  await page.getByRole("button", { name: "Vibe Code", exact: true }).click();
  await page.getByRole("button", { name: "Agent access" }).click();
  const dialog = page.getByRole("dialog", { name: "Project agents" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Associate agent" }).click();
  await dialog.getByLabel("Agent name").fill("Dot");
  await dialog.getByLabel("Retrieve instructions").check();
  await dialog.getByRole("button", { name: "Associate agent" }).click();
  await expect(dialog.getByLabel("Agent credential")).toBeVisible();
  await dialog.getByRole("button", { name: "Dismiss credential" }).click();
  await dialog.getByLabel("Leave an instruction").fill("Review the project changes.");
  await dialog.getByRole("button", { name: "Save instruction" }).click();
  await expect(dialog.getByText("Instruction saved.", { exact: false })).toBeVisible();
  await dialog.getByText("Access and permissions").click();
  await dialog.getByLabel("Share this conversation with Dot").check();
  await dialog.getByRole("button", { name: "Edit permissions" }).click();
  await dialog.getByLabel("Read shared conversations").check();
  await dialog.getByRole("button", { name: "Save permissions" }).click();
  await expect(dialog.getByText("Project permissions saved.")).toBeVisible();
  await dialog.getByRole("button", { name: "Close project agents" }).click();
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Agent access" }).click();
  await expect(dialog.getByText("Review the project changes.")).toBeVisible();
  await dialog.getByText("Access and permissions").click();
  await expect(dialog.getByLabel("Share this conversation with Dot")).toBeChecked();
  await dialog.getByRole("button", { name: "Revoke project access" }).click();
  await expect(dialog.getByText("Project access revoked.")).toBeVisible();
});

test("a local task can link a Runium friction issue without opening it", async ({ page }) => {
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Development", exact: true }).click();
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByPlaceholder("Fix editor focus after Escape").fill("Verify linked friction");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: /Verify linked friction/ }).first().click();
  const detail = page.getByRole("complementary", { name: "Task details" });
  await detail.getByLabel("Runium issue URL").fill("https://github.com/jakerslam/Runium/issues/251");
  await detail.getByRole("button", { name: "Link issue" }).click();
  await expect(detail.getByRole("link", { name: "Runium issue #251" })).toHaveAttribute("href", "https://github.com/jakerslam/Runium/issues/251");
  await page.reload();
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Local only", exact: true }).click();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: /Verify linked friction/ }).first().click();
  await expect(detail.getByRole("link", { name: "Runium issue #251" })).toBeVisible();
});
