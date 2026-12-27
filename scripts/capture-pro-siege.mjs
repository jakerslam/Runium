// Capture paired, reproducible Pro Dev states in isolated browser contexts.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, statSync, writeFileSync } from "node:fs";

const [base, output] = process.argv.slice(2);
if (!base || !output) throw new Error("Usage: node scripts/capture-pro-siege.mjs URL OUTPUT");
mkdirSync(output, { recursive: true });
const baseline = process.env.PRO_SIEGE_BASELINE ?? "a3e2519";
const paths = execFileSync("git", ["ls-tree", "-r", "--name-only", baseline, "src"], { encoding: "utf8", maxBuffer: 20_000_000 }).trim().split("\n");
const source = paths.filter(p => /\.(tsx?|css)$/.test(p)).flatMap(name => {
  try { const content = execFileSync("git", ["show", baseline + ":" + name], { encoding: "utf8", maxBuffer: 100_000, stdio: ["ignore", "pipe", "ignore"] });
    return content.length < 25_000 ? [{ name, content }] : []; } catch { return []; }
}).slice(0, 205);
const initial = [
  { name: "index.html", content: '<!doctype html><html><body><main id="app">Counter</main><script src="script.js"></script></body></html>' },
  { name: "script.js", content: 'const app = document.querySelector("#app");\napp.textContent = "Ready";\n' },
  { name: "styles.css", content: 'body { font-family: system-ui; }\n' },
  { name: "src/example.ts", content: 'export const count: number = "invalid";\n' },
  { name: "package.json", content: '{"name":"pro-review","scripts":{"test":"vitest run"}}' },
  ...source.filter(f => f.name !== "src/example.ts"),
].map((f, i) => ({ ...f, id: "file-" + i, lang: f.name.endsWith(".html") ? "html" : f.name.endsWith(".css") ? "css" : "js" }));
const project = { id: "pro-review", name: "Pro Review", files: initial, packages: [] };
const failures = [];
const browser = await chromium.launch();
try {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    await page.addInitScript(({ theme, project }) => {
      if (window.top !== window || sessionStorage.getItem("pro-review-seeded")) return;
      localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: "match", terminal: "match" }));
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([project]));
      localStorage.setItem("lycium.code-studio.active-project.v1", project.id);
      localStorage.setItem("runium:view:" + project.id, "advanced");
      sessionStorage.setItem("pro-review-seeded", "1");
    }, { theme, project });
    await page.goto(base + "/#/studio/pro-review");
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click({ timeout: 45000 });
    await page.locator(".cm-content").first().waitFor({ timeout: 45000 });
    const shot = async name => {
      await page.waitForTimeout(350);
      await page.screenshot({ path: `${output}/${theme}-${name}.png` });
    };
    const step = async (name, fn) => {
      try { await fn(); await shot(name); }
      catch (error) { failures.push({ theme, name, error: String(error).split("\n")[0] }); await page.keyboard.press("Escape").catch(() => {}); }
    };
    const activity = async name => {
      const button = page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name, exact: true });
      if (await button.getAttribute("aria-pressed") !== "true") await button.click({ timeout: 5000 });
    };
    const quick = async query => {
      await page.keyboard.press("Control+p");
      await page.getByRole("dialog", { name: "Open file" }).getByRole("searchbox").fill(query);
    };
    if (process.env.PRO_SIEGE_DIAGNOSTICS_ONLY) {
      await step("diagnostics", async () => {
        await page.locator(".dv-tab").filter({ hasText: /^Problems$/ }).first().click({ timeout: 5000 });
      });
      await page.close();
      continue;
    }
    if (process.env.PRO_SIEGE_TASKS_ONLY) {
      await step("tasks", async () => {
        await page.getByRole("button", { name: "Workflows", exact: true }).click({ timeout: 5000 });
        await page.getByText("Discover and configure development tasks", { exact: true }).click();
        await page.getByRole("region", { name: "Development tasks" }).waitFor({ timeout: 5000 });
      });
      await page.close();
      continue;
    }
    if (process.env.PRO_SIEGE_NAV_ONLY) {
      for (const [name, query] of [["quick-open", "buildPlanner"], ["large-project", "src/compiler"]]) {
        await step(name, async () => {
          await quick(query);
          await page.getByRole("dialog", { name: "Open file" }).getByRole("option").first().waitFor();
        });
        await page.keyboard.press("Escape");
      }
      await page.close();
      continue;
    }
    await step("default", async () => {});
    await step("explorer", async () => { await activity("Files"); });
    await step("tabs", async () => {
      for (const file of ["styles.css", "script.js", "src/example.ts"]) { await quick(file); await page.keyboard.press("Enter"); }
    });
    await step("diagnostics", async () => { await page.locator(".dv-tab").filter({ hasText: /^Problems$/ }).first().click({ timeout: 5000 }); });
    await step("git", async () => { await activity("Git"); await page.getByRole("button", { name: "Initialize local repository" }).click({ timeout: 5000 });
      await page.locator(".cp-git-branch").waitFor({ timeout: 180000 });
      const git = page.getByRole("region", { name: "Local Git" });
      await git.getByRole("checkbox", { name: /^script\.js/ }).check({ timeout: 15000 });
      await git.getByRole("button", { name: "Stage selected", exact: true }).click();
      await git.getByRole("textbox", { name: "Commit message" }).fill("Initial script");
      await git.getByText("Commit identity", { exact: true }).click();
      await git.getByRole("textbox", { name: "Author" }).fill("Pro Review");
      await git.getByRole("textbox", { name: "Email" }).fill("review@example.com");
      await git.getByRole("button", { name: /Commit$/ }).click();
      await git.getByText(/Committed [a-f0-9]+/).waitFor({ timeout: 60000 }); });
    await step("diff", async () => {
      await quick("script.js"); await page.keyboard.press("Enter");
      const editor = page.locator(".cm-content").first(); await editor.click(); await page.keyboard.press("Control+End");
      await page.keyboard.insertText("\n// Review change\n");
      await activity("Git");
      await page.getByRole("region", { name: "Local Git" }).getByRole("button", { name: "Refresh working tree" }).first().click();
      await page.getByRole("region", { name: "Local Git" }).getByRole("checkbox", { name: /^script\.js/ }).check({ timeout: 15000 });
      await page.getByRole("button", { name: "Compare selected to HEAD" }).click();
      await page.getByText("Diff: script.js", { exact: true }).waitFor({ timeout: 5000 });
    });
    await step("terminal", async () => { await activity("Terminal"); });
    await step("tasks", async () => {
      await page.getByRole("button", { name: "Workflows", exact: true }).click({ timeout: 5000 });
      await page.getByText("Discover and configure development tasks", { exact: true }).click();
      await page.getByRole("region", { name: "Development tasks" }).waitFor({ timeout: 5000 });
    });
    await page.keyboard.press("Escape");
    await step("commands", async () => { await page.keyboard.press("Control+Shift+p"); await page.getByRole("dialog", { name: "Command palette" }).getByRole("searchbox").fill("format"); });
    await page.keyboard.press("Escape");
    await step("quick-open", async () => { await quick("buildPlanner"); });
    await page.keyboard.press("Escape");
    await step("context", async () => { await page.locator(".cp-tab").first().click({ button: "right", timeout: 5000 }); });
    await page.keyboard.press("Escape");
    await step("focus", async () => {
      await page.locator(".dv-tab").filter({ hasText: /^Editor$/ }).first().click({ button: "right" });
      await page.getByText("Maximize", { exact: true }).click();
    });
    await step("large-project", async () => { await quick("src/compiler"); });
    await page.close();
  }
} finally { await browser.close(); }
if (!process.env.PRO_SIEGE_NAV_ONLY && !process.env.PRO_SIEGE_TASKS_ONLY && !process.env.PRO_SIEGE_DIAGNOSTICS_ONLY) writeFileSync(output + "/capture-results.json", JSON.stringify({ viewport: "1440x900", files: initial.length, failures }, null, 2));
console.log(JSON.stringify({ files: initial.length, failures }));
