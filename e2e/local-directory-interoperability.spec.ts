import { ensureActivityOpen } from "./helpers/activity";
import { test, expect } from "@playwright/test";
import { acceptRuniumDialog } from "./helpers/runiumSelect";

test("unsupported local folder access explains the portable import options", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: undefined });
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "Connect local folder" }).click();
  await expect(page.locator(".cp-explorer-toolbar[role='status']")).toContainText("This browser does not support local folder access. Use Upload Folder or ZIP import instead.");
});

test("connected local folder detects, resolves, and reloads external changes", async ({ page }) => {
  await page.addInitScript(() => {
    const files = new Map<string, string>([["index.html", "<h1>Local directory starter</h1>"]]);
    const fileHandle = (name: string) => ({
      kind: "file",
      async getFile() { return new File([files.get(name) ?? ""], name); },
      async createWritable() {
        let content = "";
        return {
          async write(data: string | Uint8Array) { content = typeof data === "string" ? data : new TextDecoder().decode(data); },
          async close() { files.set(name, content); },
        };
      },
    });
    const directory = {
      kind: "directory",
      name: "lesson-site",
      async *entries() { for (const name of files.keys()) yield [name, fileHandle(name)] as const; },
      async getDirectoryHandle() { throw new DOMException("Not found", "NotFoundError"); },
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (!files.has(name) && !options?.create) throw new DOMException("Not found", "NotFoundError");
        if (!files.has(name)) files.set(name, "");
        return fileHandle(name);
      },
    };
    Object.assign(window, {
      showDirectoryPicker: async () => directory,
      __runiumTestDisk: files,
    });
  });

  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await ensureActivityOpen(page.getByRole("button", { name: "Files", exact: true }));
  await page.getByRole("button", { name: "Explorer actions" }).click();
  await page.getByRole("menuitem", { name: "Connect local folder" }).click();
  await expect(page.getByRole("button", { name: "Pro Dev", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Connected local folder" })).toContainText("lesson-site");
  await expect(page.locator(".cm-content").first()).toContainText("Local directory starter");

  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("<h1>Runium version</h1>");
  await expect(page.locator(".cm-content").first()).toContainText("Runium version");
  await page.getByRole("button", { name: "Save changes to folder" }).click();
  await expect(page.locator(".cp-explorer-toolbar[role='status']")).toContainText("Saved 1 changed file");

  await page.locator(".cm-content").first().click();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.insertText("<h1>Second Runium version</h1>");
  await expect(page.locator(".cm-content").first()).toContainText("Second Runium version");
  await page.evaluate(() => (window as Window & { __runiumTestDisk: Map<string, string> }).__runiumTestDisk.set("index.html", "<h1>External version</h1>"));
  await page.getByRole("button", { name: "Save changes to folder" }).click();
  await expect(page.locator(".cp-explorer-toolbar[role='status']")).toContainText("changed both in Runium and in the connected folder");
  await page.getByRole("button", { name: "Overwrite external changes" }).click();
  await acceptRuniumDialog(page);
  await expect.poll(() => page.evaluate(() => (window as Window & { __runiumTestDisk: Map<string, string> }).__runiumTestDisk.get("index.html"))).toBe("<h1>Second Runium version</h1>");

  await page.evaluate(() => (window as Window & { __runiumTestDisk: Map<string, string> }).__runiumTestDisk.set("index.html", "<h1>Reloaded from disk</h1>"));
  await page.getByRole("button", { name: "Reload from folder" }).click();
  await expect(page.locator(".cp-explorer-toolbar[role='status']")).toContainText("Reloaded");
  await expect(page.locator(".cm-content").first()).toContainText("Reloaded from disk");
  await page.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByRole("region", { name: "Connected local folder" })).toHaveCount(0);
});
