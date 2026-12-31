import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

// Layout transitions are an explicit estimate. Playwright does not open a phone keyboard.
function estimatedLayoutChanges(text: string) {
  let layout = "letters", changes = 0;
  for (const char of text) {
    const next = /[a-zA-Z ]/.test(char) ? "letters" : "symbols";
    if (next !== layout) { changes++; layout = next; }
  }
  return changes;
}

test("compare character entry with structured insertion", async ({ page }) => {
  test.skip(!process.env.RUN_MOBILE_TOURNAMENT, "Development-only input audit");
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/mobile-tournament/index.html");
  const editor = page.getByRole("textbox", { name: "Tournament code editor" });
  const results: object[] = [];
  for (const candidate of ["A", "B", "C", "D", "E"]) {
    for (const task of ["variable", "declaration"]) {
      await page.getByRole("navigation", { name: "Candidate" }).getByRole("button", { name: new RegExp("^" + candidate + " ·") }).click();
      await page.getByLabel("Language").selectOption(task === "variable" ? "js" : "css");
      await editor.click();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.press("Backspace");
      const start = performance.now();
      let characters = 0, controls = 0, navigation = 0;
      const type = async (value: string) => {
        for (const char of value) { await page.keyboard.type(char); characters++; }
      };
      const click = async (name: string) => { await page.getByRole("button", { name, exact: true }).click(); controls++; };
      const source = task === "variable" ? "const count = 1;" : "color: red;";
      if (candidate === "A") {
        await type(source);
      } else {
        if (candidate === "B") await click("Code palette");
        if (candidate === "E") await click("Insert structure");
        await click(task === "variable" ? "Variable" : "Declaration");
        await type(task === "variable" ? "count" : "color");
        await page.keyboard.press("Tab"); navigation++;
        await type(task === "variable" ? "1" : "red");
      }
      await expect(editor).toContainText(source);
      results.push({ candidate, task, characters, controls, navigation, estimatedLayoutChanges: candidate === "C" ? null : estimatedLayoutChanges(candidate === "A" ? source : task === "variable" ? "count1" : "colorred"), milliseconds: Math.round(performance.now() - start) });
    }
  }
  await mkdir("test-results", { recursive: true });
  await writeFile("test-results/mobile-character-audit.json", JSON.stringify(results, null, 2) + "\n");
});
