import { expect, test, type Page } from "@playwright/test";
import { chooseProjectTemplate } from "./helpers/projectMenu";

test.skip(process.env.RUNIUM_PREVIEW === "1" || process.env.VITE_LOCAL_COMPLETION_EXPERIMENT !== "true",
  "Local completion tests require the explicitly enabled development experiment.");

const shortcut = process.platform === "darwin" ? "Meta+Alt+Space" : "Control+Alt+Space";

async function setup(page: Page) {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const events: unknown[] = [];
    (window as unknown as { localCompletionEvents: unknown[] }).localCompletionEvents = events;
    class TestWorker {
      onmessage: ((event: MessageEvent) => void) | null = null;
      onerror: (() => void) | null = null;
      private stopped = false;
      postMessage(message: { type: string; id?: number; context?: unknown; download?: boolean }) {
        events.push(message);
        setTimeout(() => {
          if (this.stopped) return;
          const data = message.type === "load" ? { type: "ready", milliseconds: 5 }
            : { type: "suggestion", id: message.id, text: "value + 1;", milliseconds: 10 };
          this.onmessage?.(new MessageEvent("message", { data }));
        }, message.type === "suggest" ? 100 : 10);
      }
      terminate() { this.stopped = true; }
    }
    window.Worker = new Proxy(NativeWorker, {
      construct(target, args) {
        return String(args[0]).includes("localCompletion.worker") ? new TestWorker() : Reflect.construct(target, args);
      },
    });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  const options = page.getByRole("region", { name: "Project options" });
  await page.getByRole("button", { name: "Project Options" }).click();
  await options.getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("region", { name: "Project Settings" });
  await settings.getByRole("button", { name: "Download and enable" }).click();
  await expect(settings.getByRole("button", { name: "Disable local completion" })).toBeVisible();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "script.js", exact: true }).click();
  return page.getByRole("textbox", { name: "Code editor script.js" });
}

test("local completion requires activation, accepts and dismisses without changing other editing", async ({ page }) => {
  const editor = await setup(page);
  await editor.fill("function increment(value) {\n  return ");
  await editor.press("ControlOrMeta+End");
  await editor.press(shortcut);
  await expect(page.locator(".cm-local-ghost")).toHaveText("value + 1;");
  await editor.press("Escape");
  await expect(page.locator(".cm-local-ghost")).toHaveCount(0);
  await expect(editor).toContainText("return");
  await editor.press("ControlOrMeta+End");
  await editor.press(shortcut);
  await expect(page.locator(".cm-local-ghost")).toBeVisible();
  await editor.press("Tab");
  await expect(editor).toContainText("return value + 1;");
  await expect(page.locator(".cm-local-ghost")).toHaveCount(0);
});

test("late suggestions are discarded after edits and file switches", async ({ page }) => {
  const editor = await setup(page);
  await editor.fill("function increment(value) {\n  return ");
  await editor.press("ControlOrMeta+End");
  await editor.press(shortcut);
  await editor.press("x");
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "index.html", exact: true }).click();
  await page.waitForTimeout(250);
  await expect(page.locator(".cm-local-ghost")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Code editor index.html" })).not.toContainText("value + 1;");
});

test("switching projects discards pending local suggestions", async ({ page }) => {
  const editor = await setup(page);
  await editor.fill("function increment(value) {\n  return ");
  await editor.press("ControlOrMeta+End");
  await editor.press(shortcut);
  await page.getByRole("button", { name: "Project Options" }).click();
  const submenu = page.locator(".rn-project-submenu").filter({ hasText: "New project" });
  await submenu.locator("summary").click();
  await submenu.getByRole("button", { name: "Web project", exact: true }).click();
  await page.waitForTimeout(250);
  await expect(page.locator(".cm-local-ghost")).toHaveCount(0);
});

test("local models can be removed and deterministic completion remains available", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("region", { name: "Project Settings" });
  await settings.getByRole("button", { name: "Remove downloaded models" }).click();
  await expect(settings.getByRole("status")).toHaveText("Downloaded models removed.");
  await expect(settings.getByRole("button", { name: "Download and enable" })).toBeVisible();
  await page.getByRole("dialog", { name: "Project Settings" }).getByRole("button", { name: "Close settings" }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await chooseProjectTemplate(page, "React + TypeScript");
  await page.getByRole("tree", { name: "Project files" }).getByRole("button", { name: "App.tsx", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor App.tsx" });
  await editor.fill("const value = Math.");
  await editor.press("ControlOrMeta+End");
  await page.keyboard.press("Control+Space");
  await expect(page.locator(".cm-tooltip-autocomplete")).toBeVisible();
});

test("unavailable worker reports an error without disabling normal editing", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, "Worker", { value: undefined }); });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("region", { name: "Project Settings" });
  await settings.getByRole("button", { name: "Download and enable" }).click();
  await expect(settings.getByRole("status")).toContainText("requires workers");
});

test("cached model activation does not request a download", async ({ page }) => {
  await page.addInitScript(() => {
    const requests: unknown[] = [];
    (window as unknown as { completionRequests: unknown[] }).completionRequests = requests;
    const NativeWorker = window.Worker;
    window.Worker = new Proxy(NativeWorker, { construct(target, args) {
      if (!String(args[0]).includes("localCompletion.worker")) return Reflect.construct(target, args);
      return {
        onmessage: null as ((event: MessageEvent) => void) | null,
        onerror: null,
        postMessage(message: unknown) {
          requests.push(message);
          setTimeout(() => this.onmessage?.(new MessageEvent("message", { data: { type: "ready", milliseconds: 1 } })), 10);
        },
        terminate() {},
      };
    } });
  });
  await page.goto("/workspace");
  await page.evaluate(async () => {
    const cache = await caches.open("runium-local-completion-v1");
    const base = "https://huggingface.co/onnx-community/tiny_starcoder_py-ONNX/resolve/9ae1629f0d52e8e9a54b89a748cab0b749e3c54c/";
    for (const file of ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"])
      await cache.put(base + file, new Response("{}"));
  });
  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.getByRole("region", { name: "Project options" }).getByRole("button", { name: "Project settings" }).click();
  const settings = page.getByRole("region", { name: "Project Settings" });
  await settings.getByRole("button", { name: "Enable cached model" }).click();
  await expect(settings.getByRole("button", { name: "Disable local completion" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { completionRequests: unknown[] }).completionRequests))
    .toEqual([expect.objectContaining({ type: "load", download: false })]);
});
