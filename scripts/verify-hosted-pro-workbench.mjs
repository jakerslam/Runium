// Verify the deployed workbench in isolated browser storage.
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const [base, expectedCommit, output] = process.argv.slice(2);
if (!base || !expectedCommit || !output) throw new Error("Provide URL, expected commit and output directory.");
mkdirSync(output, { recursive: true });
const source = readFileSync("src/runtime/proWorkbenchNavigation.ts", "utf8");
const browser = await chromium.launch();
const results = [];
try {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(({ source, theme }) => {
      if (window.top !== window || localStorage.getItem("hosted-pro-seed")) return;
      localStorage.setItem("runium:theme:v1", JSON.stringify({ app: theme, editor: theme, terminal: theme }));
      const files = [
        { id: "source", name: "src/navigation.ts", lang: "ts", content: source },
        { id: "consumer", name: "src/consumer.ts", lang: "ts", content: 'import { workbenchMatch } from "./navigation";\nexport const score = workbenchMatch("file", "fi");' },
        { id: "html", name: "index.html", lang: "html", content: "<html><body><h1>Hosted preview</h1></body></html>" },
      ];
      localStorage.setItem("lycium_code_sandbox_projects_v1", JSON.stringify([{ id: "hosted-pro", name: "Hosted Pro verification", files, packages: [] }]));
      localStorage.setItem("hosted-pro-seed", "1");
    }, { source, theme });
    const url = new URL(base);
    url.hash = "/studio/hosted-pro";
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Pro Dev", exact: true }).click();
    const quick = page.getByRole("dialog", { name: "Open file" });
    const open = async name => {
      await page.keyboard.press("Control+p");
      await quick.getByRole("searchbox").fill(name);
      await page.keyboard.press("Enter");
      const editor = page.getByRole("textbox", { name: "Code editor " + name }).first();
      await editor.waitFor();
      return editor;
    };
    await open("src/navigation.ts");
    await page.frameLocator("iframe").first().getByRole("heading", { name: "Hosted preview" }).waitFor({ timeout: 15000 });
    await page.screenshot({ path: path.join(output, "hosted-" + theme + ".png") });
    await page.getByRole("toolbar", { name: "Workspace views" }).getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search all project files" }).fill("workbenchMatch");
    await page.getByRole("button", { name: /Line \d+.*workbenchMatch/ }).first().waitFor();
    const editor = await open("src/consumer.ts");
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.insertText("\n// hosted verification");
    await page.keyboard.press("Control+s");
    await page.waitForTimeout(1200);
    await page.reload();
    const pro = page.getByRole("button", { name: "Pro Dev", exact: true });
    if (await pro.getAttribute("aria-pressed") !== "true") await pro.click();
    const restored = await open("src/consumer.ts");
    await restored.getByText("hosted verification", { exact: false }).waitFor();
    await page.getByRole("button", { name: "Project Options" }).click();
    await page.getByRole("button", { name: "About Runium" }).click();
    const identity = await page.getByRole("dialog").innerText();
    if (!identity.includes(expectedCommit)) throw new Error("Unexpected build identity: " + identity);
    if (errors.length) throw new Error("Browser errors: " + errors.join("; "));
    results.push({ theme, identity, quickOpen: true, search: true, preview: true, editReload: true, errors });
    await context.close();
  }
  writeFileSync(path.join(output, "hosted-verification.json"), JSON.stringify({ base, expectedCommit, results }, null, 2) + "\n");
} finally {
  await browser.close();
}
