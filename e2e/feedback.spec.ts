import { openWorkspaceAction } from "./helpers/projectMenu";
import { expect, test } from "@playwright/test";

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
test("feedback preserves a failed draft and sends only consented diagnostics", async ({ page }) => {
  const payloads: unknown[] = [];
  await page.route("**/api/feedback", async route => {
    payloads.push(route.request().postDataJSON());
    await route.fulfill(payloads.length === 1
      ? { status: 503, json: { error: "Try again later." } }
      : { status: 201, json: { ok: true } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await openWorkspaceAction(page, "Feedback");
  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  await dialog.getByRole("radio", { name: "Suggest an improvement" }).check();
  await dialog.getByRole("textbox", { name: "Description" }).fill("Please improve navigation");
  await dialog.getByRole("button", { name: "Send feedback" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Try again later.");
  await expect(dialog.getByRole("textbox", { name: "Description" })).toHaveValue("Please improve navigation");
  await dialog.locator("details.feedback-options > summary").click();
  await dialog.getByRole("checkbox", { name: "Include basic diagnostic information" }).check();
  await dialog.locator("details.feedback-options details > summary").click();
  await expect(dialog.locator("pre")).toContainText("390x844");
  await dialog.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Thank you. Your feedback was sent.")).toBeVisible();
  expect(payloads[0]).toMatchObject({ category: "suggestion", description: "Please improve navigation", context: { view: "Simple Dev" } });
  expect(payloads[1]).toMatchObject({ category: "suggestion", diagnostics: { viewport: "390x844" } });
});

test("feedback includes explicitly attached screenshot and reproduction details", async ({ page }) => {
  let payload: unknown;
  await page.route("**/api/feedback", route => {
    payload = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { ok: true } });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Feedback", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  await dialog.getByLabel("Description").fill("Preview did not update");
  await dialog.locator("details.feedback-details > summary").click();
  await dialog.getByLabel("Steps to reproduce").fill("Edit HTML and run");
  await dialog.getByLabel("Expected behavior").fill("Updated preview");
  await dialog.getByLabel("Actual behavior").fill("Old preview");
  await dialog.getByLabel("Attach screenshot").setInputFiles({
    name: "screen.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await dialog.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByText("Thank you. Your feedback was sent.")).toBeVisible();
  expect(payload).toMatchObject({ reproduction: "Edit HTML and run", expected: "Updated preview",
    actual: "Old preview", screenshot: { mime: "image/png", base64: png } });
});

test("feedback previews pasted and dropped screenshots and rejects invalid images", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await openWorkspaceAction(page, "Feedback");
  const dialog = page.getByRole("dialog", { name: "Send feedback" });
  const description = dialog.getByLabel("Description");
  await description.fill("Keep this draft");
  const invalid = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["not an image"], "bad.png", { type: "image/png" }));
    return data;
  });
  await description.evaluate((element, data) => element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: data })), invalid);
  await expect(dialog.getByRole("alert")).toContainText("valid PNG");
  const data = await page.evaluateHandle(value => {
    const data = new DataTransfer();
    const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
    data.items.add(new File([bytes], "screen.png", { type: "image/png" }));
    return data;
  }, png);
  await description.evaluate((element, transfer) => element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: transfer })), data);
  await expect(dialog.getByAltText("Attached screenshot preview")).toBeVisible();
  await dialog.getByRole("button", { name: "Remove screenshot" }).click();
  await expect(dialog.getByAltText("Attached screenshot preview")).toHaveCount(0);
  await dialog.getByText("Attach screenshot", { exact: true }).evaluate((element, transfer) =>
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: transfer })), data);
  await expect(dialog.getByAltText("Attached screenshot preview")).toBeVisible();
  await expect(description).toHaveValue("Keep this draft");
});

test("feedback is available across development views and projects", async ({ page }) => {
  await page.goto("/workspace");
  for (const view of ["Pro Dev", "Vibe Code", "Simple Dev"]) {
    await page.getByRole("button", { name: view, exact: true }).click();
    await page.getByRole("button", { name: "Feedback", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Send feedback" });
    await expect(dialog).toBeVisible();
    await dialog.locator("details.feedback-options > summary").click();
    await dialog.locator("details.feedback-options details > summary").click();
    await expect(dialog.locator("pre")).toContainText(view);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Feedback", exact: true })).toBeFocused();
  }
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("link", { name: "Open Library" }).click();
  await page.getByRole("button", { name: "Feedback", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Send feedback" })).toBeVisible();
});
