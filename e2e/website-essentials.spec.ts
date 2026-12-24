import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";
import { chooseRuniumOption } from "./helpers/runiumSelect";

test("Website starter exports optional essentials and creates a confirmed-URL sitemap without overwriting", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator("summary").filter({ hasText: "Templates" }).click();
  await chooseRuniumOption(page, page.getByRole("combobox", { name: "Create from template" }), "Website starter");
  await expect(page.frameLocator('iframe[title="Runium Preview"]').getByRole("heading", { name: "My Website" })).toBeVisible();

  await page.getByRole("button", { name: "Advanced Dev", exact: true }).click();
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator("summary").filter({ hasText: "Website essentials" }).click();
  await page.getByRole("button", { name: "Create sitemap.xml" }).click();
  const prompt = page.getByRole("dialog", { name: "Create sitemap.xml" });
  await prompt.getByRole("textbox", { name: "Value" }).fill("https://example.com/sites/runium");
  await prompt.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Created sitemap.xml from the confirmed deployment URL" })).toBeVisible();

  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator("summary").filter({ hasText: "Website essentials" }).click();
  await page.getByRole("button", { name: "Create sitemap.xml" }).click();
  const existing = page.getByRole("dialog", { name: "Runium" });
  await expect(existing).toContainText("already has sitemap.xml. It was left unchanged.");
  await existing.getByRole("button", { name: "OK" }).click();

  const downloadPromise = page.waitForEvent("download");
  await page.locator("summary").filter({ hasText: "Export" }).click();
  await page.getByRole("button", { name: "Source ZIP", exact: true }).click();
  const download = await downloadPromise;
  const sourceArchive = unzipSync(await readFile((await download.path())!));
  expect(Object.keys(sourceArchive)).toEqual(expect.arrayContaining(["index.html", "public/favicon.svg", "public/robots.txt", "public/manifest.webmanifest", "404.html", "public/sitemap.xml"]));
  expect(strFromU8(sourceArchive["public/sitemap.xml"]!)).toContain("https://example.com/sites/runium/");
  expect(strFromU8(sourceArchive["public/robots.txt"]!)).toContain("User-agent: *");
  expect(JSON.parse(strFromU8(sourceArchive["public/manifest.webmanifest"]!)).start_url).toBe(".");

  const buildDownloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Project Options" }).click();
  await page.locator("summary").filter({ hasText: "Export" }).click();
  await page.getByRole("button", { name: "Compiled build", exact: true }).click();
  const buildDownload = await buildDownloadPromise;
  const buildArchive = unzipSync(await readFile((await buildDownload.path())!));
  expect(Object.keys(buildArchive)).toEqual(expect.arrayContaining(["src/public/favicon.svg", "src/public/robots.txt", "src/public/manifest.webmanifest", "src/public/sitemap.xml", "src/404.html", "dist/index.html", "dist/404.html", "dist/favicon.svg", "dist/robots.txt", "dist/manifest.webmanifest", "dist/sitemap.xml"]));
});
