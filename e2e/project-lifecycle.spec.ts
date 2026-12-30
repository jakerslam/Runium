import { dismissHomeInvitation } from "./helpers/homeInvitation";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Home helps a new user create a project, resume it, import and find templates", async ({ page }) => {
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await expect(page.getByRole("heading", { name: "One workspace. Multiple ways to build." })).toBeVisible();
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Templates" }).click();
  await expect(page.getByRole("heading", { name: "Templates", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Import", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByLabel("Project name").fill("First website");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page.getByRole("button", { name: "Open First website" })).toBeVisible();
  await page.getByRole("button", { name: "Open First website" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
});

test("GitHub import is reachable from Home and branch selection is clear", async ({ page }) => {
  await page.route("**/repos/example/demo**", route => {
    const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS", "access-control-allow-headers": "authorization, accept, x-github-api-version" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (route.request().url().includes("/branches?")) return route.fulfill({ json: [{ name: "main" }, { name: "preview" }], headers: cors });
    return route.fulfill({ json: { default_branch: "main" }, headers: cors });
  });
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await page.getByRole("navigation", { name: "Home navigation" }).getByRole("button", { name: "Import", exact: true }).click();
  await page.getByRole("button", { name: /GitHub repository/ }).click();
  await expect(page.getByRole("heading", { name: "Import from GitHub" })).toBeVisible();
  await page.getByLabel("Repository URL").fill("https://github.com/example/demo");
  await page.getByRole("button", { name: "Load branches" }).click();
  await expect(page.getByLabel("GitHub branch")).toHaveValue("main");
  await page.getByLabel("GitHub branch").selectOption("preview");
  await expect(page.getByLabel("GitHub branch")).toHaveValue("preview");
  await page.getByText("Advanced import options").click();
  await expect(page.getByText("Import full history, branches and tags", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "Import from GitHub" }).click();
  await expect(page).toHaveURL(/#\/home\/github$/);
  await expect(page.getByRole("heading", { name: "Import from GitHub" })).toBeVisible();
});

test("GitHub import remains usable at narrow and wide viewport widths", async ({ page }) => {
  await page.goto("/#/home/github");
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("heading", { name: "Import from GitHub" })).toBeVisible();
    await expect(page.getByLabel("Repository URL")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("backup round trip preserves source and organization across browser profiles", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await page.goto("/#/home/overview");
  await dismissHomeInvitation(page);
  await page.getByRole("button", { name: "Create project", exact: true }).click();
  await page.getByLabel("Project name").fill("Portable website");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/#\/studio\//);
  await page.getByRole("link", { name: "Runium", exact: true }).click();
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("button", { name: "Favorite Portable website" }).click();
  await page.getByRole("button", { name: "Actions for Portable website" }).click();
  await page.getByRole("button", { name: "Project details" }).click();
  await page.getByLabel("Tags").fill("web, demo");
  await page.getByLabel("Collection").fill("Portfolio");
  await page.getByRole("button", { name: "Save details" }).click();
  await page.getByRole("button", { name: "Actions for Portable website" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export backup/ }).click();
  const bytes = await readFile((await (await download).path())!);
  const backup = JSON.parse(bytes.toString());
  expect(backup.library.projects[backup.projects[0].id]).toMatchObject({ favorite: true, collection: "Portfolio", tags: ["web", "demo"] });
  expect(backup.projects[0].files.some(file => file.name.endsWith("index.html"))).toBe(true);
  const context = await browser.newContext();
  try {
    const restored = await context.newPage();
    await restored.goto(new URL("/#/home/import", page.url()).href);
    await restored.getByRole("button", { name: "Import", exact: true }).click();
    const chooser = restored.waitForEvent("filechooser");
    await restored.getByRole("button", { name: /Project backup/ }).click();
    await (await chooser).setFiles({ name: "workspace.json", mimeType: "application/json", buffer: bytes });
    const confirmation = restored.getByRole("dialog");
    await expect(confirmation.getByText("Import 1 project(s) as new copies?")).toBeVisible();
    await confirmation.getByRole("button", { name: "Import", exact: true }).click();
    await expect(restored.getByRole("button", { name: "Open Portable website" })).toBeVisible();
    await restored.getByRole("button", { name: "Favorites", exact: true }).click();
    await expect(restored.getByRole("button", { name: "Remove favorite Portable website" })).toHaveAttribute("aria-pressed", "true");
    await restored.locator(".home-filter-disclosure summary").click();
    await restored.getByLabel("Filter folder").selectOption("Portfolio");
    await restored.locator(".home-filter-disclosure summary").click();
    await expect(restored.getByRole("button", { name: "Open Portable website" })).toBeVisible();
  } finally { await context.close(); }
});
