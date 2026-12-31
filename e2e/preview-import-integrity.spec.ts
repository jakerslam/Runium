import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openSimpleFile } from "./helpers/simpleFile";

async function exportFiles(page: Page) {
  await page.getByRole("button", { name: "Project Options" }).click();
  const menu = page.getByRole("region", { name: "Project options" });
  const section = menu.locator(".rn-project-submenu").filter({ hasText: "Export" });
  if (!await section.evaluate(el => (el as HTMLDetailsElement).open)) await section.locator("summary").click();
  const download = page.waitForEvent("download");
  await section.getByRole("button", { name: "Source ZIP", exact: true }).click();
  return unzipSync(await readFile((await (await download).path())!));
}

test("import and editing preserve unrelated HTML bytes", async ({ page }) => {
  const original = '\uFEFF<!DOCTYPE html>\n<html>  <head><script src="https://cdn.example.test/library.js"></script></head><body><p>Keep this formatting</p></body></html>\n';
  const root = "<html><body><h1>Home</h1></body></html>";
  await page.route("https://cdn.example.test/**", route => route.abort());
  const archive = zipSync({
    "nested/index-old.html": strToU8(original),
    "index.html": strToU8(root),
  });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "integrity.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("integrity");
  const before = await exportFiles(page);
  expect(before["nested/index-old.html"]).toEqual(strToU8(original));
  expect(strFromU8(before["index.html"]!)).toBe(root);
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await openSimpleFile(page, "index.html");
  await page.getByRole("textbox", { name: "Code editor index.html", exact: true }).fill("<html><body><h1>Edited</h1></body></html>");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  const after = await exportFiles(page);
  expect(after["nested/index-old.html"]).toEqual(strToU8(original));
});

test("source ZIP preserves nested Unicode paths, BOMs and binary assets after an unrelated edit", async ({ page }) => {
  const files = {
    "index.html": strToU8("<!doctype html><h1>Original</h1>"),
    "pages/café.html": strToU8('\uFEFF<!doctype html>\r\n<html><head><script src="https://example.test/lib.js"></script></head><body>你好</body></html>\r\n'),
    "assets/图.bin": Uint8Array.from([0, 255, 128, 13, 10, 42]),
  };
  await page.route("https://example.test/**", route => route.abort());
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  await (await chooser).setFiles({ name: "unicode.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(files)) });
  await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("unicode");
  await page.getByRole("button", { name: "Simple Dev", exact: true }).click();
  await openSimpleFile(page, "index.html");
  await page.getByRole("textbox", { name: "Code editor index.html", exact: true }).fill("<!doctype html><h1>Edited</h1>");
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.locator('[data-save-state="saved"]')).toBeVisible();
  const exported = await exportFiles(page);
  for (const name of ["pages/café.html", "assets/图.bin"] as const) expect(exported[name]).toEqual(files[name]);
  expect(strFromU8(exported["index.html"]!)).toContain("Edited");
});
