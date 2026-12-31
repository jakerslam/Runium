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
    for (const task of ["HTML form", "CSS styling", "JavaScript function", "Edit and resume"] as const) {
      const start = Date.now();
      let actions = 0;
      const act = async (operation: () => Promise<unknown>) => { await operation(); actions++; };
      const lang = task === "HTML form" ? "html" : task === "CSS styling" ? "css" : "js";
      await act(() => language.selectOption(lang));
      await act(() => editor.click());
      await act(() => page.keyboard.press("ControlOrMeta+a"));
      await act(() => page.keyboard.press("Backspace"));
      if (task === "Edit and resume") {
        await act(() => page.keyboard.type("const name = 'Old';", { delay: 10 }));
        await expect(editor).toContainText("Old");
        const word = await editor.locator(".cm-line").first().evaluate(line => {
          const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
          let node: Node | null;
          while ((node = walker.nextNode())) {
            const index = node.textContent?.indexOf("Old") ?? -1;
            if (index >= 0) {
              const range = document.createRange();
              range.setStart(node, index);
              range.setEnd(node, index + 3);
              const rect = range.getBoundingClientRect();
              return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
            }
          }
          throw new Error("Visible word not found");
        });
        await act(() => page.mouse.dblclick(word.x, word.y));
        await act(() => page.keyboard.insertText("Runium"));
        const end = await editor.locator(".cm-line").first().evaluate(line => {
          const range = document.createRange();
          const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
          let node: Node | null;
          let last: Node | null = null;
          while ((node = walker.nextNode())) if (node.textContent?.length) last = node;
          if (!last) throw new Error("Empty line");
          const length = last.textContent!.length;
          range.setStart(last, length - 1);
          range.setEnd(last, length);
          const rect = range.getBoundingClientRect();
          return { x: rect.right - 1, y: rect.y + rect.height / 2 };
        });
        await act(() => page.mouse.click(end.x, end.y));
        await act(() => page.keyboard.press("ArrowRight"));
        await act(() => page.keyboard.press("Enter"));
        await act(() => page.keyboard.type("console.log(name);", { delay: 10 }));
        await expect(editor).toContainText("const name = 'Runium';");
        await expect(editor).toContainText("console.log(name);");
      } else if (candidate === "A") {
        const source = task === "HTML form" ? '<form><input name="email"><button>Send</button></form>' :
          task === "CSS styling" ? ".card { color: blue; }" :
          "function check(items) { for (const item of items) { if (item) return true; } return false; }";
        await act(() => page.keyboard.insertText(source));
        await expect(editor).toContainText(source);
      } else {
        if (candidate === "B" || candidate === "E") {
          await act(() => page.getByRole("button", { name: candidate === "B" ? "Code palette" : "Insert structure", exact: true }).click());
        }
        const structure = task === "HTML form" ? "Form" : task === "CSS styling" ? "Declaration" : "Function";
        await act(() => page.getByRole("button", { name: structure, exact: true }).click());
        await act(() => page.keyboard.insertText(task === "HTML form" ? "Email" : task === "CSS styling" ? "background" : "check"));
        await act(() => page.keyboard.press("Tab"));
        await act(() => page.keyboard.insertText(task === "HTML form" ? "email" : task === "CSS styling" ? "blue" : "items"));
        if (task === "JavaScript function") {
          await act(() => page.keyboard.press("Tab"));
          await act(() => page.keyboard.insertText("for (const item of items) { if (item) return true; } return false;"));
          await expect(editor).toContainText("function check(items)");
          await expect(editor).toContainText("for (const item of items) { if (item) return true; }");
        } else if (task === "HTML form") {
          await expect(editor).toContainText("<form>");
          await expect(editor).toContainText("Email");
        } else {
          await expect(editor).toContainText("background: blue;");
        }
      }
      results.push({ candidate, task, actions, milliseconds: Date.now() - start });
    }
  }
  await writeFile(evidence + "/measurements.json", JSON.stringify(results, null, 2) + "\n");
  testInfo.annotations.push({ type: "measurement", description: "Actions are browser commands, not physical taps. Text insertion is one command." });
});

test("contextual suggestions and custom keyboard respond to input", async ({ page }) => {
  test.skip(!process.env.RUN_MOBILE_TOURNAMENT, "Development-only design tournament");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/mobile-tournament/index.html");
  const editor = page.getByRole("textbox", { name: "Tournament code editor" });
  await page.getByRole("button", { name: "D · Contextual composer" }).click();
  await editor.click();
  await page.keyboard.type("if (");
  await expect(page.getByLabel("Contextual suggestions").getByRole("button").first()).toHaveText("If/else");
  await page.getByRole("button", { name: "C · Coding keyboard" }).click();
  await expect(editor).toHaveAttribute("inputmode", "none");
  await page.getByLabel("Coding keyboard").getByRole("button", { name: "q", exact: true }).click();
  await expect(editor).toContainText("q");
});
