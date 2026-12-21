import { describe, expect, it } from "vitest";
import * as ts from "typescript";
import { lintTypeScriptProject } from "./typeScriptLint";

describe("TypeScript worker AST lint rules", () => {
  it("detects debugger and loose equality with source locations", () => {
    const diagnostics = lintTypeScriptProject(ts, [
      { name: "src/main.ts", content: "if (a == b) {\n  debugger;\n}" },
    ]);
    expect(diagnostics.map(item => item.rule)).toEqual(["js/eqeqeq", "js/no-debugger"]);
    expect(diagnostics[0]).toMatchObject({ line: 1, column: 7, severity: "warning" });
    expect(diagnostics[1]).toMatchObject({ line: 2, column: 3, severity: "error" });
  });

  it("ignores the same text inside comments and literals", () => {
    expect(lintTypeScriptProject(ts, [{ name: "main.js", content: '// debugger; a == b\nconst text = "debugger; a == b";' }])).toEqual([]);
  });
});
