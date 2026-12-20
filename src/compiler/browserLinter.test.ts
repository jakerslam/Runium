import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { lintProjectFiles } from "./browserLinter";

describe("browserLinter (AST-based)", () => {
  it("detects JS/TS and CSS AST diagnostics with accurate line numbers", () => {
    const project = makeProject("Lint", "blank");
    project.files = [
      { id: "c", name: "styles.css", lang: "css", content: ".a {\n  color: red !important;\n  color: blue;\n}\n.empty {}" },
      { id: "j", name: "script.ts", lang: "js", content: "if (a == b) {\n  debugger;\n}" },
    ];
    const diags = lintProjectFiles(project);
    expect(diags.map(d => d.rule)).toEqual([
      "css/no-important",
      "css/no-duplicate-properties",
      "css/no-empty-rule",
      "js/eqeqeq",
      "js/no-debugger",
    ]);
    expect(diags[0]).toMatchObject({ file: "styles.css", line: 2, severity: "warning" });
    expect(diags[4]).toMatchObject({ file: "script.ts", line: 2, severity: "error" });
  });

  it("does not produce false positives inside comments, strings, or template literals", () => {
    const project = makeProject("Clean", "blank");
    project.files = [
      {
        id: "j",
        name: "script.js",
        lang: "js",
        content: [
          '// debugger; if (a == b) {}',
          'const s = "debugger; a == b";',
          'const t = `a == b`;',
          'if (a === b) { console.log(s, t); }',
        ].join("\n"),
      },
      {
        id: "c",
        name: "styles.css",
        lang: "css",
        content: '/* color: red !important; */ .ok { content: "!important"; color: green; }',
      },
    ];
    expect(lintProjectFiles(project)).toEqual([]);
  });
});
