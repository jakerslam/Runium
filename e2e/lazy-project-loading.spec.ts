import { expect, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { clickProjectSubmenuAction } from "./helpers/projectMenu";

test("large projects open individual files without loading all bodies and preserve unopened files on save", async ({ page }) => {
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.getAll;
    const counts: number[] = [];
    Object.assign(window, { bodyStoreReads: counts });
    IDBObjectStore.prototype.getAll = function (...args: Parameters<typeof original>) {
      if (this.name === "project-file-content") counts.push(1);
      return original.apply(this, args);
    };
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await page.getByRole("button", { name: "Explorer actions" }).click();
  const entries: Record<string, Uint8Array> = {
    "a.js": strToU8("const a = 1;"),
    "b.js": strToU8("const untouched = 42;"),
  };
  for (let i = 0; i < 205; i++) entries[`bulk/file-${i}.txt`] = strToU8(`source ${i}`);
  await page.locator('input[type="file"][accept=".zip,application/zip"]').last().setInputFiles({
    name: "large.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(entries)),
  });
  const tree = page.getByRole("tree", { name: "Project files" });
  await expect(tree.getByRole("button", { name: "a.js", exact: true })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await expect(tree.getByRole("button", { name: "a.js", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { bodyStoreReads: number[] }).bodyStoreReads.length)).toBe(0);
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search all project files" }).fill("source 204");
  await expect(page.getByText(/bulk\/file-204\.txt/)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { bodyStoreReads: number[] }).bodyStoreReads.length)).toBe(0);
  await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Files", exact: true }).click();
  await tree.getByRole("button", { name: "a.js", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Code editor a.js" }).first();
  await expect(editor).toContainText("const a = 1;");
  await editor.fill("const a = 2;");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved locally", { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
  await tree.getByRole("button", { name: "b.js", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor b.js" }).first()).toContainText("const untouched = 42;");
  await tree.getByRole("button", { name: "a.js", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Code editor a.js" }).first()).toContainText("const a = 2;");
  await page.getByRole("button", { name: "Project Options" }).click();
  const downloadPromise = page.waitForEvent("download");
  await clickProjectSubmenuAction(page, "Export", "Source ZIP");
  const download = await downloadPromise;
  const files = unzipSync(await readFile((await download.path())!));
  expect(strFromU8(files["b.js"]!)).toBe("const untouched = 42;");
  expect(strFromU8(files["bulk/file-204.txt"]!)).toBe("source 204");
});
