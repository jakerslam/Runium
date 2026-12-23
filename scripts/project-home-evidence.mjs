import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const output = "docs/project-home/evidence";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await context.addInitScript(() => {
  if (localStorage.getItem("home-evidence-seeded")) return;
  const names = ["Portfolio", "Lycium", "Market Opportunity Explorer", "Python utilities", "Website starter", "Data dashboard"];
  const projects = names.map((name, i) => ({
    id: "evidence-" + i, name, packages: i === 1 ? ["react"] : [],
    files: [{ id: "file-" + i, name: i === 3 ? "main.py" : i === 1 ? "src/App.tsx" : "index.html", lang: i === 3 || i === 1 ? "js" : "html", content: i === 3 ? "print('Hello')" : "<h1>Hello</h1>" }],
  }));
  localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
  localStorage.setItem("runium:library:metadata:v1", JSON.stringify(Object.fromEntries(projects.map((p,i) => [p.id, { description: "", tags: [], collection: "", favorite: i === 0, modified: Date.now() - i * 86400000, opened: Date.now() - i * 86400000 }]))));
  localStorage.setItem("home-evidence-seeded", "1");
});
const page = await context.newPage();
const base = process.env.HOME_URL || "http://127.0.0.1:5192";
const shot = async name => { await page.screenshot({ path: output + "/" + name + ".png" }); };
if (process.env.BASELINE_URL) {
  await page.goto(process.env.BASELINE_URL + "/projects");
  await page.getByRole("heading", { name: "Project library" }).waitFor();
  await page.waitForTimeout(700);
  console.log("Baseline", (await page.locator("body").innerText()).includes("Portfolio"));
  await shot("01-before");
}
await page.goto(base + "/#/home/library");
await page.getByRole("button", { name: "Open Portfolio" }).waitFor();
await shot("02-library-grid");
await page.getByRole("button", { name: "Actions for Portfolio" }).click();
await shot("03-project-menu");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "List view" }).click();
await shot("04-library-list");
await page.getByRole("button", { name: "Grid view" }).click();
for (const [name, file] of [["Overview","05-overview"],["Templates","06-templates"],["Import","07-import"]]) {
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
  await shot(file);
}
await page.getByRole("button", { name: "Library", exact: true }).click();
await page.getByRole("button", { name: "Open Portfolio" }).click();
await page.getByRole("button", { name: "Advanced Dev", exact: true }).waitFor();
await shot("08-studio-home-link");
await page.getByRole("link", { name: "Runium", exact: true }).click();
await page.getByRole("button", { name: "Open Portfolio" }).waitFor();
await page.setViewportSize({ width: 390, height: 844 });
await shot("09-mobile");
const empty = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await empty.goto(base + "/#/home/library");
await empty.getByText("No projects found").waitFor();
await empty.screenshot({ path: output + "/10-empty.png" });
await browser.close();
