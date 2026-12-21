import { describe, expect, it } from "vitest";
import { formatCode, lintJavaScriptProject } from "./codeStudioFormatting";

describe("browser-based source tooling", () => {
  it("formats SQL without moving the cursor outside the formatted query", async () => {
    const source = "select id,name from books where id=1";
    const result = await formatCode(source, "query.sql", source.length);
    expect(result.formatted).toContain("SELECT\n  id,\n  name");
    expect(result.formatted).toContain("WHERE\n  id = 1");
    expect(result.cursorOffset).toBeGreaterThan(0);
    expect(result.cursorOffset).toBeLessThanOrEqual(result.formatted.length);
  });

  it("runs ESLint rules in the browser build and returns actionable source positions", async () => {
    const diagnostics = await lintJavaScriptProject([{ name: "main.js", content: "debugger;\n" }]);
    expect(diagnostics).toEqual([expect.objectContaining({
      file: "main.js",
      line: 1,
      rule: "eslint/no-debugger",
      severity: "error",
    })]);
  });
});
