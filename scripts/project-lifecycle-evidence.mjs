import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.HOME_URL || "http://127.0.0.1:5271";
const phase = process.env.EVIDENCE_PHASE || "replay";
const output = "docs/project-lifecycle/evidence/" + phase;
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const shot = name => page.screenshot({ path: output + "/" + name + ".png" });
  await page.goto(base + "/#/home/overview");
  await page.getByRole("dialog", { name: "Welcome to Runium" })
    .getByRole("button", { name: "Continue locally" }).click();
  await page.getByRole("heading", { name: /Overview|Your workspace|One workspace/ }).first().waitFor();
  await shot("01-first-home");
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await shot("02-empty-library");
  await page.getByRole("button", { name: /^(Home|Overview)$/, exact: true }).click();
  const names = ["Portfolio", "Market dashboard", "Python utilities", "React workspace", "Studio notes", "API explorer", "Garden planner", "Design system", "Release checklist", "Travel journal"];
  for (const name of names) {
    await page.getByRole("button", { name: "New project", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog.getByLabel("Project name").fill(name);
    await dialog.getByRole("button", { name: "Create project" }).click();
    await page.getByRole("link", { name: "Runium", exact: true }).click();
  }
  await page.getByRole("button", { name: "Library", exact: true }).click();
  const favorite = page.getByRole("button", { name: "Favorite Portfolio" });
  if (await favorite.count()) await favorite.click();
  else {
    await page.getByRole("button", { name: "Actions for Portfolio" }).click();
    await page.getByRole("button", { name: "Add to favorites" }).click();
  }
  await page.getByRole("button", { name: /^(Home|Overview)$/, exact: true }).click();
  await page.getByRole("button", { name: "Open Portfolio" }).first().waitFor();
  await shot("03-returning-home");
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await shot("04-library-grid");
  if (phase === "final" || phase === "replay") {
    const studies = [
      ["creative", ".home-projects:not(.is-list){grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))}.home-card-art{aspect-ratio:1.8}"],
      ["dashboard", ".home-projects:not(.is-list){grid-template-columns:1fr;gap:4px}.home-card-art{display:none}.home-card-info{display:flex;align-items:center;gap:16px;padding:10px 78px 10px 36px}.home-card-info strong{flex:1}.home-menu-wrap{bottom:5px}.home-favorite-toggle{top:5px;right:39px}"],
      ["adaptive", ""]
    ];
    for (const [name, css] of studies) {
      const style = css ? await page.addStyleTag({ content: css }) : null;
      await shot("study-" + name);
      if (style) await style.evaluate(el => el.remove());
    }
  }
  await page.getByRole("button", { name: "Actions for Portfolio" }).click();
  await shot("05-project-actions");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "List view" }).click();
  await shot("06-library-list");
  for (const name of ["Templates", "Import", "Trash", "Settings"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("heading", { name, exact: true }).first().waitFor();
    await shot("07-" + name.toLowerCase());
  }
  await page.getByRole("link", { name: "Runium", exact: true }).first().click();
  await page.getByRole("button", { name: "Library", exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await shot("08-mobile-navigation");
  await page.getByRole("button", { name: "Library", exact: true }).click();
  await shot("09-mobile-library");
  await writeFile(output + "/session.json", JSON.stringify({ phase, fixtureProjects: 10, desktop: "1440x900", mobile: "390x844" }, null, 2) + "\n");
  await context.close();
} finally { await browser.close(); }
