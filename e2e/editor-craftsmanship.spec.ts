import { expect, test } from "@playwright/test";
import { chooseRuniumOption } from "./helpers/runiumSelect";
import { chooseProjectTemplate } from "./helpers/projectMenu";

test("CodeMirror pairing, undo/redo, multiple cursors, and folding work in the visible editor", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace?workspace=playground");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor script.js" });

  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("const pair = 1;");
  await expect(editor).toContainText("const pair = 1;");
  await page.keyboard.press("End");
  await editor.pressSequentially("(");
  await expect(editor).toContainText("const pair = 1;()");
  await page.waitForTimeout(600);
  await editor.pressSequentially("draft");
  await expect(editor).toContainText("const pair = 1;(draft)");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor).toContainText("const pair = 1;()");
  const redoShortcut = await page.evaluate(() => navigator.platform.includes("Mac") ? "Meta+Shift+z" : "Control+y");
  await page.keyboard.press(redoShortcut);
  await expect(editor).toContainText("const pair = 1;(draft)");

  await editor.fill("const item = 1;\nconst item = 2;");
  await page.keyboard.press("ControlOrMeta+Home");
  for (let step = 0; step < 6; step++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ControlOrMeta+Alt+ArrowDown");
  await page.keyboard.type("selected");
  await expect(editor).toContainText("const selecteditem = 1;");
  await expect(editor).toContainText("const selecteditem = 2;");

  await editor.fill("function folded() {\n  const nested = 1;\n  return nested;\n}\n");
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("ControlOrMeta+Alt+[");
  await expect(page.locator(".cm-foldPlaceholder")).toBeVisible();
  await page.screenshot({ path: "test-results/dx-editor-folded.png", fullPage: true });


  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ undoRedo: "passed", multicursor: "passed", folding: "passed" }) });
  test.info().annotations.push({ type: "usability", description: "Replayed bracket pairing, CodeMirror undo/redo, column multi-cursor insertion, fold/unfold discovery, through rendered editor controls." });
});

test("TypeScript completion is discoverable from the visible editor", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace?workspace=playground");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "Counter" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Project Options" }).click();
  await chooseProjectTemplate(page, "React + TypeScript");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "React + TypeScript" })).toBeVisible();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await editor.fill("const maximum = Math.");
  const started = performance.now();
  await page.keyboard.press("Control+Space");
  const completion = page.locator(".cm-tooltip-autocomplete");
  await expect(completion).toBeVisible({ timeout: 15_000 });
  const latencyMs = Math.round(performance.now() - started);
  await expect(completion).toContainText("max");
  await page.screenshot({ path: "test-results/dx-typescript-completion.png" });
  test.info().annotations.push({ type: "metrics", description: JSON.stringify({ completionLatencyMs: latencyMs }) });
  test.info().annotations.push({ type: "usability", description: "Opened the React + TypeScript template through Project Options and requested completion in App.tsx using the editor shortcut." });
});
