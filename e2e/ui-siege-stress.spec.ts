import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test, type Page } from "@playwright/test";
import { writeFile } from "node:fs/promises";

// Mulberry32 keeps a failed run reproducible across browsers and Node versions.
function randomFor(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

async function visible(page: Page, selector: string) {
  return page.locator(selector).first().isVisible();
}

test.describe.configure({ mode: "parallel" });

for (let sequence = 0; sequence < 10; sequence++) {
  const seed = 81230 + sequence;
  test(`UI siege seed ${seed}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    const random = randomFor(seed);
    const log: { step: number; action: string; view: string }[] = [];
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const fixture = sequence % 3;
    let view = "Pro Dev";
    const viewButton = (name: string) => page.getByRole("button", { name, exact: true });
    try {
      await page.setViewportSize({ width: [1024, 1280, 1440, 1920, 2560][sequence % 5], height: sequence % 2 ? 720 : 900 });
      await page.goto("/");
      await dismissHomeInvitation(page);
      await viewButton("New project").click();
      await viewButton("Create project").last().click();
      await viewButton("Pro Dev").click();
      await expect(page.locator(".cp-editor-pane .cm-content").first()).toBeVisible();
      // Three disposable, persisted layouts: default, closed editor, and alternate panel.
      if (fixture === 1) {
        await viewButton("Close Editor").click();
        await page.reload();
        await dismissHomeInvitation(page);
        await viewButton("Pro Dev").click();
      } else if (fixture === 2) {
        await viewButton("Add panel").click();
        await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /^Project Search/ }).click();
        await page.reload();
        await dismissHomeInvitation(page);
        await viewButton("Pro Dev").click();
      }
      for (let step = 0; step < 100; step++) {
        const actions: { name: string; run: () => Promise<void> }[] = [];
        for (const next of ["Simple Dev", "Pro Dev", "Vibe Code"]) {
          if (next !== view) actions.push({ name: `view:${next}`, run: async () => {
            await viewButton(next).click();
            await expect(viewButton(next)).toHaveAttribute("aria-pressed", "true");
            view = next;
          } });
        }
        if (view === "Pro Dev") {
          if (await viewButton("Add panel").isVisible()) actions.push({ name: "catalog:escape", run: async () => {
            await viewButton("Add panel").click();
            const dialog = page.getByRole("dialog", { name: "Add a workspace panel" });
            await expect(dialog).toBeVisible();
            await page.keyboard.press("Escape");
            await expect(dialog).toHaveCount(0);
          } });
          for (const file of ["index.html", "style.css", "script.js"]) {
            const row = page.locator(".cp-explorer").getByRole("button", { name: file, exact: true });
            const editor = page.getByRole("textbox", { name: `Code editor ${file}` });
            if (await row.isVisible() && !await editor.isVisible()) actions.push({ name: `file:${file}`, run: async () => {
              await row.click();
              await expect(editor).toBeVisible();
              // Empty source files are valid; the editor label identifies the opened file.
            } });
          }
        }
        const options = viewButton("Project Options");
        if (await options.isVisible()) actions.push({ name: "project-menu:escape", run: async () => {
          await options.click();
          await expect(page.locator(".rn-project-options-popover").first()).toBeVisible();
          await page.keyboard.press("Escape");
        } });
        if (!actions.length) throw new Error("No available interaction");
        const action = actions[Math.floor(random() * actions.length)]!;
        log.push({ step, action: action.name, view });
        await action.run();
        await expect(viewButton(view)).toHaveAttribute("aria-pressed", "true");
        if (errors.length) throw new Error(`Runtime error: ${errors.join("; ")}`);
      }
    } catch (error) {
      await info.attach("failure.png", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
      throw error;
    } finally {
      await writeFile(info.outputPath("interaction-log.json"), JSON.stringify({ seed, fixture, log, errors }, null, 2));
      await info.attach("interaction-log.json", { body: JSON.stringify({ seed, fixture, log, errors }, null, 2), contentType: "application/json" });
    }
  });
}
