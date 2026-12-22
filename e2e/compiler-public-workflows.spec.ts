import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";
import { makeProject } from "../src/components/Utilities/codePlaygroundHelpers";
import { encodeStudioShare } from "../src/runtime/codeStudioShare";
import { openProjectSubmenu } from "./helpers/projectMenu";

test("public workspace compiles and exports a mixed template project", async ({ page }) => {
  const project = makeProject("Template workflow", "blank");
  project.files = [
    { id: "page", name: "index.njk", lang: "html", content: '<main class="notice"><h1>{{ "Verified template" }}</h1>{% include "partials/header.njk" %}</main><script type="module" src="./script.ts"></script>' },
    { id: "header", name: "partials/header.njk", lang: "html", content: "<p>Nested include</p>" },
    { id: "style", name: "styles.scss", lang: "css", content: "$accent: #2457ce; .notice { color: $accent; }" },
    { id: "script", name: "script.ts", lang: "js", content: 'const main: HTMLElement | null = document.querySelector("main"); main?.setAttribute("data-ready", "yes");' },
  ];
  await page.goto("/#code=" + encodeStudioShare({ version: 1, project }));
  await page.getByRole("button", { name: "Save Copy & Run" }).click();
  const preview = page.frameLocator('iframe[title="Runium Preview"]');
  await expect(preview.getByRole("heading", { name: "Verified template" })).toBeVisible({ timeout: 30000 });
  await expect(preview.getByText("Nested include")).toBeVisible();
  await expect(preview.locator("main")).toHaveAttribute("data-ready", "yes");
  await expect(preview.locator("main")).toHaveCSS("color", "rgb(36, 87, 206)");
  await page.getByRole("button", { name: "Project Options" }).click();
  await openProjectSubmenu(page, "Export");
  const downloading = page.waitForEvent("download", { timeout: 60000 });
  await page.getByRole("button", { name: "Compiled build", exact: true }).click();
  const download = await downloading;
  const archive = unzipSync(await readFile((await download.path())!));
  expect(strFromU8(archive["dist/index.njk"] ?? archive["dist/index.html"] ?? new Uint8Array())).toContain("Verified template");
  expect(archive["build-manifest.json"]).toBeDefined();
});
