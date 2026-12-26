import { expect, test } from "@playwright/test";
import { openSimpleFile } from "./helpers/simpleFile";

test("source, selection and scroll survive all three development views", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    if (window.top !== window || localStorage.getItem("continuity-fixture")) return;
    const files = [
      { id: "entry", name: "index.html", lang: "html", content: "<h1>Continuity preview</h1>" },
      { id: "source", name: "src/source.js", lang: "js", content: Array.from({ length: 400 }, (_, i) => "const line" + i + " = " + i + ";").join("\n") },
    ];
    localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "continuity", name: "Continuity", files, packages: [] }]));
    localStorage.setItem("continuity-fixture", "1");
  });
  await page.goto("/#/studio/continuity");
  const view = (name: string) => page.getByRole("button", { name, exact: true });
  await view("Simple Dev").click();
  await openSimpleFile(page, "src/source.js");
  const editor = page.getByRole("textbox", { name: "Code editor src/source.js" });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+Home");
  await page.keyboard.press("Shift+End");
  const selected = await page.evaluate(() => window.getSelection()?.toString());
  expect(selected).toContain("const line0");
  const scroll = page.locator(".cm-scroller:visible").filter({ has: editor });
  // The visible editor owns the scroll container.
  await scroll.evaluate(element => { element.scrollTop = 1600; });
  await expect.poll(() => scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(1000);
  const top = await scroll.evaluate(element => element.scrollTop);
  await view("Pro Dev").click();
  await expect(editor).toBeVisible();
  await view("Vibe Code").click();
  await expect(page.getByRole("textbox", { name: "Message Runium" })).toBeVisible();
  await view("Simple Dev").click();
  await expect(editor).toBeVisible();
  await expect.poll(() => scroll.evaluate(element => element.scrollTop)).toBeGreaterThan(top - 100);
  await editor.focus();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(selected);
  await page.keyboard.press("End");
  await page.keyboard.insertText(" // retained");
  await view("Pro Dev").click();
  await expect(editor).toContainText("retained");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.reload();
  await view("Simple Dev").click();
  await openSimpleFile(page, "src/source.js");
  await expect(editor).toContainText("retained");
});

test("repeated view transitions retain one preview and record session resource use", async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/workspace");
  await expect(page.locator('iframe[title="Runium Preview"]')).toHaveCount(1);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  const samples: { round: number; heap: number; nodes: number; listeners: number; frames: number; elapsedMs: number }[] = [];
  const start = Date.now();
  for (let round = 0; round < 12; round++) {
    for (const name of ["Simple Dev", "Pro Dev", "Vibe Code"]) {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
    }
    await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics");
    const metric = (name: string) => metrics.find((item: { name: string; value: number }) => item.name === name)?.value ?? 0;
    const frames = await page.locator('iframe[title="Runium Preview"]').count();
    expect(frames).toBe(1);
    samples.push({ round, heap: metric("JSHeapUsedSize"), nodes: metric("Nodes"),
      listeners: metric("JSEventListeners"), frames, elapsedMs: Date.now() - start });
  }
  await testInfo.attach("workspace-session-resources", {
    body: JSON.stringify(samples, null, 2), contentType: "application/json",
  });
  await cdp.detach();
});
