import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const variant of ["compact", "wide", "row"]) {
  await page.goto(pathToFileURL(resolve("docs/project-home/design-candidates.html")).href + "?variant=" + variant);
  await page.screenshot({ path: "docs/project-home/evidence/study-" + variant + ".png" });
}
await browser.close();
