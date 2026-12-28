import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const output = "docs/quality/evidence/home-craft-finish";
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const measurements = [];
const pages = ["overview", "library", "development", "import", "templates", "integrations", "trash", "settings"];
for (const [revision, base] of [["before", process.env.BEFORE_URL || "http://127.0.0.1:5582"], ["after", process.env.AFTER_URL || "http://127.0.0.1:5581"]]) {
  for (const theme of ["light", "dark"]) for (const size of ["desktop", "phone"]) {
    const context = await browser.newContext({ viewport: size === "desktop" ? { width: 1440, height: 900 } : { width: 390, height: 844 }, colorScheme: theme });
    await context.addInitScript(({ theme }) => {
      if (localStorage.getItem("sidebar-capture")) return;
      const projects = ["Portfolio", "Market dashboard", "Python utilities", "Landing page", "Data explorer", "Design system"].map((name, i) => ({
        id: "capture-" + i, name, packages: [], files: [{ id: "file-" + i, name: "index.html", lang: "html", content: `<!doctype html><html><head><style>
          *{box-sizing:border-box}body{margin:0;background:#${["edf3fb","f6f0e8","e9f3ef","f0edf9","eef2f8","f9f0ed"][i]};font:16px system-ui;color:#243247;padding:22px}
          nav{font-size:11px;letter-spacing:2px;color:#51667e;border-bottom:1px solid #aab6c6;padding-bottom:10px}h1{font-size:30px;line-height:1.1;margin:16px 0 8px}p{font-size:13px;color:#526477;margin:0 0 14px}.cards{display:flex;gap:8px}.box{background:white;border:1px solid #ccd6df;border-radius:8px;padding:12px;flex:1}.bar{height:8px;background:#7299c5;border-radius:4px;margin:7px 0}
          </style></head><body><nav>WORKSPACE / ${String(i+1).padStart(2,"0")}</nav><h1>${name}</h1><p>Project overview and recent activity</p><div class="cards"><div class="box"><b>Activity</b><div class="bar" style="width:80%"></div><div class="bar" style="width:52%"></div></div><div class="box"><b>Summary</b><div class="bar" style="width:65%"></div></div></div></body></html>` }],
      }));
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify(projects));
      localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" }));
      localStorage.setItem("runium:library:metadata:v1", JSON.stringify({
        projects: Object.fromEntries(projects.map((p, i) => [p.id, { favorite: i === 0, collection: i < 3 ? "Launch" : "Experiments", opened: Date.now() - i * 86400000, modified: Date.now() - i * 86400000 }])),
        collections: ["Launch", "Experiments"]
      }));
      const now = new Date().toISOString();
      localStorage.setItem("runium:coordination:local:v1", JSON.stringify({ version: 1, revision: 1, tasks: [
        ["Review navigation", "in_progress", "high"], ["Verify preview", "ready", "medium"], ["Publish starter", "backlog", "low"]
      ].map(([title,status,priority], i) => ({ id: "task-"+i, projectId: "capture-0", title, status, priority, description: "", intendedScope: {files:[],directories:[],domains:[],excluded:[]}, dependencies: [], acceptanceCriteria: [], blockers: [], source:"local", revision:1, createdAt:now, updatedAt:now })) }));
      localStorage.setItem("sidebar-capture", "1");
    }, { theme });
    const page = await context.newPage();
    for (const name of pages) {
      const start = Date.now();
      await page.goto(base + "/#/home/" + name);
      await page.getByRole("heading", { name: name[0].toUpperCase() + name.slice(1), exact: true, level: 1 }).waitFor();
      if (name === "development") {
        await page.getByRole("button", { name: "Local only", exact: true }).click();
        await page.getByText(/Local-only mode/).waitFor();
      }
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
for (const [revision, base] of [["before", process.env.BEFORE_URL || "http://127.0.0.1:5582"], ["after", process.env.AFTER_URL || "http://127.0.0.1:5581"]]) {
  for (const theme of ["light", "dark"]) for (const size of ["desktop", "phone"]) {
    const context = await browser.newContext({ viewport: size === "desktop" ? { width: 1440, height: 900 } : { width: 390, height: 844 }, colorScheme: theme });
    await context.addInitScript(theme => localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" })), theme);
    const page = await context.newPage();
    for (const name of pages) {
      await page.goto(base + "/#/home/" + name);
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.waitForTimeout(350);
      await page.screenshot({ path: output + "/" + [revision, "empty", theme, size, name].join("-") + ".jpg", type: "jpeg", quality: 75 });
    }
    if (size === "phone") {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
      await page.screenshot({ path: output + "/" + [revision, theme, "phone-navigation"].join("-") + ".jpg", type: "jpeg", quality: 75 });
    }
    await context.close();
  }
}
await browser.close();
