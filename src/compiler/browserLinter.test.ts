import { describe, expect, it } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { lintProjectFiles } from "./browserLinter";

describe("browserLinter", () => {
  it("reports HTML, CSS, and JS diagnostics with file, line, and rule", () => {
    const project = makeProject("Lint", "blank");
    project.files = [
      { id: "h", name: "index.html", lang: "html", content: '<div id="dup"></div>\n<div id="dup"></div>\n<img src="a.png">' },
      { id: "c", name: "styles.css", lang: "css", content: ".a { color: red !important; }" },
      { id: "j", name: "script.js", lang: "js", content: "if (a == b) {\n  debugger;\n}" },
    ];
    const diags = lintProjectFiles(project);
    expect(diags.map(d => d.rule)).toEqual([
      "html/no-duplicate-id",
      "html/img-alt",
      "css/no-important",
      "js/eqeqeq",
      "js/no-debugger",
    ]);
    expect(diags[0]).toMatchObject({ file: "index.html", line: 2, severity: "warning" });
    expect(diags[4]).toMatchObject({ file: "script.js", line: 2, severity: "error" });
  });
});
