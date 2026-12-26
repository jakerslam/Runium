import { expect, test } from "@playwright/test";

test("Simple Dev defers the TypeScript worker until project diagnostics are opened", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let typecheckWorkerRequested = false;
  page.on("request", request => {
    if (new URL(request.url()).pathname.endsWith("/code-studio/typecheck-worker.js")) typecheckWorkerRequested = true;
  });
  await page.goto("/workspace?workspace=playground");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.waitForTimeout(700);
  expect(typecheckWorkerRequested).toBe(false);

  const workerRequest = page.waitForRequest(request => new URL(request.url()).pathname.endsWith("/code-studio/typecheck-worker.js"));
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await workerRequest;
  expect(typecheckWorkerRequested).toBe(true);
  await expect(page.getByRole("toolbar", { name: "Workspace views" })).toBeVisible();
});
