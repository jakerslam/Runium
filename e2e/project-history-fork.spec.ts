import { test, expect } from "@playwright/test";
import { chooseRuniumOption } from "./helpers/runiumSelect";

test("forking a history revision creates a separately selectable project", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "History", exact: true }).click();

  const history = page.locator("section[aria-label='Project History']");
  const settings = history.locator(".cp-history-settings");
  if (!(await settings.evaluate(element => element.hasAttribute("open")))) await settings.locator("summary").click();
  await chooseRuniumOption(page, history.getByRole("combobox", { name: "Project history retention" }), "10 revisions");
  const creation = history.locator(".cp-history-create");
  if (!(await creation.evaluate(element => element.hasAttribute("open")))) await creation.locator("summary").click();
  const saveSnapshot = history.getByRole("button", { name: "Save snapshot" });
  for (let index = 0; index < 11; index += 1) {
    await expect(saveSnapshot).toBeEnabled();
    const name = `Retention check ${index}`;
    await history.getByRole("textbox", { name: "New snapshot name" }).fill(name);
    await saveSnapshot.click();
    await expect(saveSnapshot).toBeEnabled();
    await expect(history.getByText(name, { exact: true }).first()).toBeVisible();
  }
  await expect(history.locator("article")).toHaveCount(10);
  await history.getByRole("textbox", { name: "New snapshot name" }).fill("Independent fork point");
  await saveSnapshot.click();
  await expect(saveSnapshot).toBeEnabled();
  await expect(history.getByText("Independent fork point", { exact: true }).first()).toBeVisible();
  await expect(history.locator("article")).toHaveCount(10);
  const revision = history.locator("article").filter({ hasText: "Independent fork point" }).first();
  await expect(revision).toBeVisible();
  await revision.locator(".cp-history-revision-menu > summary").click();
  await revision.getByRole("button", { name: "Fork revision" }).click();

  const projects = page.getByRole("combobox", { name: "Select project" });
  await expect(projects).toContainText("(fork)");
  await projects.click();
  const projectOptions = page.getByRole("option");
  await expect(projectOptions).toHaveCount(2);
  await expect(projectOptions.filter({ hasText: "(fork)" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator(".cm-content").first()).toContainText("Counter");
  await expect(page.frameLocator("iframe[title='Runium Preview']").getByRole("heading", { name: "Counter" })).toBeVisible();
});
