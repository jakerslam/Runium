import { expect, test } from "@playwright/test";
import { readdir } from "node:fs/promises";

test("browser formatters and linters run locally in dev and production builds", async ({ page }) => {
  await page.goto("/workspace");
  const moduleURL = process.env.RUNIUM_PREVIEW === "1"
    ? `/assets/${(await readdir("dist/assets")).find(file => /^codeStudioFormatting-.*\.js$/.test(file))}`
    : "/src/components/Utilities/codeStudioFormatting.ts";
  const result = await page.evaluate(async (url) => {
    const tooling = await import(url);
    const js = await tooling.formatCode("const greeting='hello'", "src/main.js", 0, {
      projectFiles: [{ name: ".prettierrc.json", content: '{"singleQuote":false,"semi":false}' }],
    });
    const python = await tooling.formatCode("value=  1\n", "main.py", 0);
    const sql = await tooling.formatCode("select id,name from books where id=1", "query.sql", 0);
    const eslint = await tooling.lintJavaScriptProject([{ name: "main.js", content: "debugger;\n" }]);
    const pythonLint = await tooling.lintPythonProject([{ name: "main.py", content: "import os\nvalue = 1\n" }]);
    const sqlLint = await tooling.lintSqlProject([{ name: "query.sql", content: "select ( from t" }]);
    const pythonFixes = await tooling.fixPythonProjectFiles([{ name: "main.py", content: "import os\nvalue = 1\n" }]);
    const styles = [
      { name: "styles.css", content: "a { color: #FFFFFF; unknown-property: 1; }" },
      { name: "styles.scss", content: "$space: 1px; .card { margin: $space; }" },
    ];
    const styleLint = await tooling.lintStyleProject(styles);
    const styleFixes = await tooling.fixStyleProjectFiles(styles);
    return {
      js: js.formatted,
      python: python.formatted,
      sql: sql.formatted,
      eslint: eslint.map(item => item.rule),
      pythonLint: pythonLint.map(item => item.rule),
      sqlLint: sqlLint.map(item => item.rule),
      pythonFixes: pythonFixes.map(item => item.content),
      styleLint: styleLint.map(item => item.rule),
      styleFixes: styleFixes.map(item => item.content),
    };
  }, moduleURL);

  expect(result.js).toContain('const greeting = "hello"');
  expect(result.js).not.toMatch(/;\s*$/);
  expect(result.python).toBe("value = 1\n");
  expect(result.sql).toContain("SELECT\n  id,");
  expect(result.eslint).toContain("eslint/no-debugger");
  expect(result.pythonLint).toContain("ruff/F401");
  expect(result.sqlLint).toContain("sql-formatter/parse");
  expect(result.pythonFixes).toContain("value = 1\n");
  expect(result.styleLint).toContain("stylelint/property-no-unknown");
  expect(result.styleFixes.some(content => /#fff/i.test(content))).toBe(true);
});
