import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const output = "docs/quality/evidence/home-sidebar";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const measurements = [];
const pages = ["overview", "library", "development", "import", "templates", "integrations", "trash", "settings"];
for (const [revision, base] of [["before", process.env.BEFORE_URL || "http://127.0.0.1:5482"], ["after", process.env.AFTER_URL || "http://127.0.0.1:5481"]]) {
  for (const theme of ["light", "dark"]) for (const size of ["desktop", "phone"]) {
    const context = await browser.newContext({ viewport: size === "desktop" ? { width: 1440, height: 900 } : { width: 390, height: 844 }, colorScheme: theme });
    await context.addInitScript(({ theme }) => {
      if (localStorage.getItem("sidebar-capture")) return;
      const projects = ["Portfolio", "Market dashboard", "Python utilities", "Landing page", "Data explorer", "Design system"].map((name, i) => ({
        id: "capture-" + i, name, packages: [], files: [{ id: "file-" + i, name: "index.html", lang: "html", content: "<h1>" + name + "</h1>" }],
      }));
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
      localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" }));
      localStorage.setItem("sidebar-capture", "1");
    }, { theme });
    const page = await context.newPage();
    for (const name of pages) {
      const start = Date.now();
      await page.goto(base + "/#/home/" + name);
      await page.getByRole("heading", { name: name[0].toUpperCase() + name.slice(1), exact: true, level: 1 }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const elapsed = Date.now() - start;
      await page.screenshot({ path: output + "/" + [revision, theme, size, name].join("-") + ".jpg", type: "jpeg", quality: 75 });
      measurements.push({ revision, theme, size, page: name, captureMs: elapsed });
    }
    if (size === "desktop") {
      await page.goto(base + "/#/home/overview");
      await page.getByRole("button", { name: "New project", exact: true }).first().click();
      await page.screenshot({ path: output + "/" + [revision, theme, "new-project-dialog"].join("-") + ".jpg", type: "jpeg", quality: 75 });
    }
    await context.close();
  }
}
await writeFile(output + "/capture-times.json", JSON.stringify(measurements, null, 2) + "\n");
for (const theme of ["light", "dark"]) for (const size of ["desktop", "phone"]) {
  const context = await browser.newContext({ viewport: size === "desktop" ? { width: 1440, height: 900 } : { width: 390, height: 844 }, colorScheme: theme });
  await context.addInitScript(theme => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" })), theme);
  const page = await context.newPage();
  for (const name of pages) {
    await page.goto((process.env.AFTER_URL || "http://127.0.0.1:5481") + "/#/home/" + name);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await page.waitForTimeout(350);
    await page.screenshot({ path: output + "/" + ["after-empty", theme, size, name].join("-") + ".jpg", type: "jpeg", quality: 75 });
  }
  await context.close();
}
await browser.close();
