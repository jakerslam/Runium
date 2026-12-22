import { expect, test } from "@playwright/test";

test("Vibe drafts remain isolated when switching projects", async ({ page }) => {
  await page.goto("/");
  const picker = page.getByRole("combobox", { name: "Select project" });
  const originalId = await picker.getAttribute("data-value");
  expect(originalId).toBeTruthy();
  await page.getByRole("button", { name: "Vibe Code" }).click();
  const draft = page.getByRole("textbox", { name: "Message Runium" });
  await draft.fill("Original project draft");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("button", { name: "New Project" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Second draft project");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(picker).toContainText("Second draft project");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Vibe Code" }).click();
  await expect(draft).toHaveValue("");
  const secondId = await picker.getAttribute("data-value");
  await draft.fill("Second project draft");
  await picker.click();
  await page.locator(`[role="option"][data-value="${originalId}"]`).click();
  await expect(draft).toHaveValue("Original project draft");
  await picker.click();
  await page.locator(`[role="option"][data-value="${secondId}"]`).click();
  await expect(draft).toHaveValue("Second project draft");
});
