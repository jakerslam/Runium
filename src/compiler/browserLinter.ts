import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export interface LintDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: "warning" | "error";
  rule: string;
  message: string;
}

export function lintProjectFiles(project: SandboxProject): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  for (const file of project.files) {
    if (file.content.startsWith("data:")) continue;
    const lines = file.content.split(/\r?\n/);

    if (file.lang === "html" && /\.html?$/i.test(file.name)) {
      const seenIds = new Set<string>();
      lines.forEach((line, idx) => {
        for (const m of line.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)) {
          const id = m[1]!;
          if (seenIds.has(id)) {
            diagnostics.push({
              file: file.name,
              line: idx + 1,
              column: (m.index ?? 0) + 1,
              severity: "warning",
              rule: "html/no-duplicate-id",
              message: `Duplicate id "${id}" in HTML.`,
            });
          }
          seenIds.add(id);
        }
        if (/<img\b(?![^>]*\balt\s*=)[^>]*>/i.test(line)) {
          diagnostics.push({
            file: file.name,
            line: idx + 1,
            column: 1,
            severity: "warning",
            rule: "html/img-alt",
            message: "<img> element is missing an alt attribute.",
          });
        }
      });
    } else if (file.lang === "css") {
      lines.forEach((line, idx) => {
        if (/!important\b/i.test(line)) {
          diagnostics.push({
            file: file.name,
            line: idx + 1,
            column: line.toLowerCase().indexOf("!important") + 1,
            severity: "warning",
            rule: "css/no-important",
            message: "Avoid !important where possible.",
          });
        }
      });
    } else if (file.lang === "js" && /\.[cm]?[jt]sx?$/i.test(file.name)) {
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("/*")) return;
        const dbg = /\bdebugger\b/.exec(line);
        if (dbg) {
          diagnostics.push({
            file: file.name,
            line: idx + 1,
            column: dbg.index + 1,
            severity: "error",
            rule: "js/no-debugger",
            message: "Unexpected 'debugger' statement.",
          });
        }
        const looseEq = /[^=!<>]==[^=]/.exec(line);
        if (looseEq) {
          diagnostics.push({
            file: file.name,
            line: idx + 1,
            column: looseEq.index + 2,
            severity: "warning",
            rule: "js/eqeqeq",
            message: "Use '===' instead of '=='.",
          });
        }
      });
    }
  }
  return diagnostics;
}
