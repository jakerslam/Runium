import type * as TypeScript from "typescript";
import type { LintDiagnostic } from "./browserLinter";

export function lintTypeScriptProject(ts: typeof import("typescript"), files: { name: string; content: string }[]): LintDiagnostic[] {
  const diagnostics: LintDiagnostic[] = [];
  for (const file of files) {
    if (file.content.startsWith("data:") || !/\.[cm]?[jt]sx?$/i.test(file.name)) continue;
    const filename = file.name;
    const kind = filename.endsWith(".tsx") ? ts.ScriptKind.TSX
      : filename.endsWith(".jsx") ? ts.ScriptKind.JSX
        : /\.(?:ts|mts|cts)$/i.test(filename) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    const sourceFile = ts.createSourceFile(filename, file.content, ts.ScriptTarget.Latest, true, kind);
    const visit = (node: TypeScript.Node) => {
      if (ts.isDebuggerStatement(node)) {
        const pos = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        diagnostics.push({ file: filename, line: pos.line + 1, column: pos.character + 1, severity: "error", rule: "js/no-debugger", message: "Unexpected 'debugger' statement." });
      } else if (ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken || node.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsToken)) {
        const pos = sourceFile.getLineAndCharacterOfPosition(node.operatorToken.getStart(sourceFile));
        const op = node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ? "==" : "!=";
        diagnostics.push({ file: filename, line: pos.line + 1, column: pos.character + 1, severity: "warning", rule: "js/eqeqeq", message: `Expected '${op === "==" ? "===" : "!=="}' instead of '${op}'.` });
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  return diagnostics;
}
