import { test, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

test("mobile input candidates complete the same coding tasks", async ({ page }, testInfo) => {
  test.skip(!process.env.RUN_MOBILE_TOURNAMENT, "Development-only design tournament");
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  const evidence = "docs/quality/evidence/mobile-input";
  await mkdir(evidence, { recursive: true });
  await page.goto("/tools/mobile-tournament/index.html");
  const editor = page.getByRole("textbox", { name: "Tournament code editor" });
  const language = page.getByRole("combobox", { name: "Language" });
  const results: { candidate: string; task: string; actions: number; milliseconds: number }[] = [];
  for (const candidate of ["A", "B", "C", "D", "E"]) {
    await page.getByRole("navigation", { name: "Candidate" }).getByRole("button", { name: new RegExp("^" + candidate + " ·") }).click();
    await language.selectOption("js");
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText("let count = 1;");
    await page.screenshot({ path: evidence + "/" + candidate + ".png" });
    for (const task of [
      { name: "HTML form", lang: "html", structure: "Form", text: '<form><input name="email"><button>Send</button></form>' },
      { name: "CSS declaration", lang: "css", structure: "Declaration", text: "color: red;" },
      { name: "JavaScript function", lang: "js", structure: "Function", text: "function check(items) { for (const item of items) { if (item) return true; } return false; }" },
      { name: "Edit and resume typing", lang: "js", structure: "Variable", text: "const name = 'Runium';" }
    ] as const) {
      const start = Date.now();
      let actions = 0;
      await language.selectOption(task.lang); actions++;
      await editor.click(); actions++;
      await page.keyboard.press("ControlOrMeta+a"); actions++;
      await page.keyboard.press("Backspace"); actions++;
      if (candidate !== "A") {
        if (candidate === "B" || candidate === "E") {
          await page.getByRole("button", { name: candidate === "B" ? "Code palette" : "Insert structure", exact: true }).click(); actions++;
        }
        await page.getByRole("button", { name: task.structure, exact: true }).click(); actions++;
        await expect(editor).toContainText(task.lang === "html" ? "form" : task.lang === "css" ? "color" : task.structure === "Function" ? "function" : "const");
        await page.keyboard.press("ControlOrMeta+z"); actions++;
      } else {
        await page.getByRole("button", { name: "(", exact: true }).click(); actions++;
        await page.keyboard.press("ControlOrMeta+z"); actions++;
      }
      await page.keyboard.insertText(task.text); actions++;
      await expect(editor).toContainText(task.text);
      results.push({ candidate, task: task.name, actions, milliseconds: Date.now() - start });
    }
  }
  await writeFile(evidence + "/measurements.json", JSON.stringify(results, null, 2) + "\n");
  testInfo.annotations.push({ type: "measurement", description: "Automation actions and elapsed time include setup and assertions, and do not measure human typing speed." });
});
