import ts from "typescript";
import postcss from "postcss";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export interface LintDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: "warning" | "error";
  rule: string;
  message: string;
}

function lintScriptAst(filename: string, content: string): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  const kind = filename.endsWith(".tsx")
    ? ts.ScriptKind.TSX
    : filename.endsWith(".jsx")
      ? ts.ScriptKind.JSX
      : filename.endsWith(".ts") || filename.endsWith(".mts") || filename.endsWith(".cts")
        ? ts.ScriptKind.TS
        : ts.ScriptKind.JS;
  const sourceFile = ts.createSourceFile(filename, content, ts.ScriptTarget.Latest, true, kind);

  const visit = (node: ts.Node) => {
    if (ts.isDebuggerStatement(node)) {
      const pos = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      diagnostics.push({
        file: filename,
        line: pos.line + 1,
        column: pos.character + 1,
        severity: "error",
        rule: "js/no-debugger",
        message: "Unexpected 'debugger' statement.",
      });
    } else if (
      ts.isBinaryExpression(node) &&
      (node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ||
        node.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsToken)
    ) {
      const pos = sourceFile.getLineAndCharacterOfPosition(node.operatorToken.getStart(sourceFile));
      const op = node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ? "==" : "!=";
      const strict = op === "==" ? "===" : "!==";
      diagnostics.push({
        file: filename,
        line: pos.line + 1,
        column: pos.character + 1,
        severity: "warning",
        rule: "js/eqeqeq",
        message: `Expected '${strict}' instead of '${op}'.`,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return diagnostics;
}

function lintCssAst(filename: string, content: string): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  try {
    const root = postcss.parse(content, { from: filename });
    root.walkRules(rule => {
      if (rule.nodes.length === 0) {
        diagnostics.push({
          file: filename,
          line: rule.source?.start?.line ?? 1,
          column: rule.source?.start?.column ?? 1,
          severity: "warning",
          rule: "css/no-empty-rule",
          message: `Empty CSS rule "${rule.selector}".`,
        });
      }
      const seenProps = new Set<string>();
      for (const child of rule.nodes) {
        if (child.type === "decl") {
          if (child.important) {
            diagnostics.push({
              file: filename,
              line: child.source?.start?.line ?? 1,
              column: child.source?.start?.column ?? 1,
              severity: "warning",
              rule: "css/no-important",
              message: `Avoid !important on "${child.prop}".`,
            });
          }
          const prop = child.prop.toLowerCase();
          if (seenProps.has(prop)) {
            diagnostics.push({
              file: filename,
              line: child.source?.start?.line ?? 1,
              column: child.source?.start?.column ?? 1,
              severity: "warning",
              rule: "css/no-duplicate-properties",
              message: `Duplicate property "${child.prop}" in rule "${rule.selector}".`,
            });
          }
          seenProps.add(prop);
        }
      }
    });
  } catch (error) {
    const err = error as { line?: number; column?: number; reason?: string; message?: string };
    diagnostics.push({
      file: filename,
      line: err.line ?? 1,
      column: err.column ?? 1,
      severity: "error",
      rule: "css/syntax",
      message: err.reason ?? err.message ?? "CSS syntax error.",
    });
  }
  return diagnostics;
}

function findHtmlLineColumn(content: string, pattern: RegExp, fromIndex = 0): { line: number; column: number; nextIndex: number } {
  pattern.lastIndex = fromIndex;
  const match = pattern.exec(content);
  if (!match) return { line: 1, column: 1, nextIndex: fromIndex };
  const prefix = content.slice(0, match.index);
  const lines = prefix.split(/\r?\n/);
  return {
    line: lines.length,
    column: (lines.at(-1)?.length ?? 0) + 1,
    nextIndex: match.index + match[0].length,
  };
}

function lintHtmlDom(filename: string, content: string): LintDiagnostic[] {
  if (typeof DOMParser === "undefined") return [];
  const diagnostics: LintDiagnostic[] = [];
  const doc = new DOMParser().parseFromString(content, "text/html");
  const seenIds = new Set<string>();
  let idCursor = 0;
  for (const el of Array.from(doc.querySelectorAll("[id]"))) {
    const id = el.getAttribute("id") ?? "";
    if (!id) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const loc = findHtmlLineColumn(content, new RegExp(`\\bid\\s*=\\s*["']${escaped}["']`, "gi"), idCursor);
    idCursor = loc.nextIndex;
    if (seenIds.has(id)) {
      diagnostics.push({
        file: filename,
        line: loc.line,
        column: loc.column,
        severity: "warning",
        rule: "html/no-duplicate-id",
        message: `Duplicate id "${id}" in HTML.`,
      });
    }
    seenIds.add(id);
  }
  let imgCursor = 0;
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const loc = findHtmlLineColumn(content, /<img\b/gi, imgCursor);
    imgCursor = loc.nextIndex;
    if (!img.hasAttribute("alt")) {
      diagnostics.push({
        file: filename,
        line: loc.line,
        column: loc.column,
        severity: "warning",
        rule: "html/img-alt",
        message: "<img> element is missing an alt attribute.",
      });
    }
  }
  return diagnostics;
}

export function lintProjectFiles(project: SandboxProject): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  for (const file of project.files) {
    if (file.content.startsWith("data:")) continue;
    if (file.lang === "js" && /\.[cm]?[jt]sx?$/i.test(file.name)) {
      diagnostics.push(...lintScriptAst(file.name, file.content));
    } else if (file.lang === "css" && /\.css$/i.test(file.name)) {
      diagnostics.push(...lintCssAst(file.name, file.content));
    } else if (file.lang === "html" && /\.html?$/i.test(file.name)) {
      diagnostics.push(...lintHtmlDom(file.name, file.content));
    }
  }
  return diagnostics;
}
