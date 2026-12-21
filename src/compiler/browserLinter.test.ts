import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { lintProjectFiles } from "./browserLinter";

describe("browserLinter (CSS and HTML checks)", () => {
  it("detects CSS AST diagnostics with accurate line numbers", async () => {
    const project = makeProject("Lint", "blank");
    project.files = [
      { id: "c", name: "styles.css", lang: "css", content: ".a {\n  color: red !important;\n  color: blue;\n}\n.empty {}" },
      { id: "j", name: "script.ts", lang: "js", content: "if (a == b) {\n  debugger;\n}" },
    ];
    const diags = await lintProjectFiles(project);
    expect(diags.map(d => d.rule)).toEqual([
      "css/no-important",
      "css/no-duplicate-properties",
      "css/no-empty-rule",
    ]);
    expect(diags[0]).toMatchObject({ file: "styles.css", line: 2, severity: "warning" });
  });

  it("does not produce false positives inside CSS comments or strings", async () => {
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
    expect(await lintProjectFiles(project)).toEqual([]);
  });

  it("reports accurate line and column numbers for HTML diagnostics", async () => {
    const fakeEl = (attrs: Record<string, string>) => ({
      getAttribute: (k: string) => attrs[k] ?? null,
      hasAttribute: (k: string) => k in attrs,
    });
    (globalThis as unknown as { DOMParser?: unknown }).DOMParser = class {
      parseFromString() {
        return {
          querySelectorAll: (sel: string) =>
            sel === "[id]" ? [fakeEl({ id: "dup" }), fakeEl({ id: "dup" })] : [fakeEl({ src: "a.png" })],
        };
      }
    };
    try {
      const project = makeProject("HTML", "blank");
      project.files = [
        {
          id: "h",
          name: "index.html",
          lang: "html",
          content: '<div id="dup">first</div>\n<p>ok</p>\n  <div id="dup">second</div>\n<img src="a.png">',
        },
      ];
      const diags = await lintProjectFiles(project);
      expect(diags.find(d => d.rule === "html/no-duplicate-id")).toMatchObject({ line: 3, column: 8 });
      expect(diags.find(d => d.rule === "html/img-alt")).toMatchObject({ line: 4, column: 1 });
    } finally {
      delete (globalThis as unknown as { DOMParser?: unknown }).DOMParser;
    }
  });
});
