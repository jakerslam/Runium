import type * as TypeScript from "typescript";
import type { TypeScriptProjectFile } from "../components/Utilities/codeStudioTypeScriptService";

export interface StudioImportScanResult {
  undeclared: string[];
  unsupportedNode: { file: string; module: string }[];
}

const NODE_BUILTINS = new Set(["assert", "buffer", "child_process", "crypto", "events", "fs", "http", "https", "os", "path", "process", "stream", "url", "util", "zlib"]);

function normalizePackageName(specifier: string): string | null {
  if (!specifier || specifier.startsWith(".") || specifier.startsWith("/") || /^(?:[a-z]+:|\/\/)/i.test(specifier)) return null;
  const clean = specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0]!;
  if (clean.startsWith("node:") || NODE_BUILTINS.has(clean)) return null;
  return /^[a-z0-9@._/-]+$/i.test(clean) ? clean : null;
}

function extractScriptContent(filename: string, content: string): string {
  return /\.(?:vue|svelte)$/i.test(filename) ? [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(match => match[1]!).join("\n") : content;
}

function extractModuleSpecifiers(ts: typeof import("typescript"), filename: string, content: string): string[] {
  const source = extractScriptContent(filename, content);
  const kind = filename.endsWith(".tsx") ? ts.ScriptKind.TSX : filename.endsWith(".jsx") ? ts.ScriptKind.JSX
    : /\.(?:ts|mts|cts)$/i.test(filename) ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const sourceFile = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, false, kind);
  const specifiers: string[] = [];
  const visit = (node: TypeScript.Node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]!)) {
      specifiers.push(node.arguments[0]!.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return specifiers;
}

export function scanStudioImports(ts: typeof import("typescript"), files: TypeScriptProjectFile[], packages: string[]): StudioImportScanResult {
  const declared = new Set(packages.map(pkg => pkg.startsWith("@") ? pkg.replace(/^(@[^/]+\/[^@]+)@.*$/, "$1") : pkg.split("@")[0]!));
  const missing = new Set<string>();
  const unsupportedNode: StudioImportScanResult["unsupportedNode"] = [];
  for (const file of files) {
    if (file.content.startsWith("data:") || !/\.(?:[cm]?[jt]sx?|vue|svelte)$/i.test(file.name)) continue;
    for (const specifier of extractModuleSpecifiers(ts, file.name, file.content)) {
      const packageName = normalizePackageName(specifier);
      if (packageName && !declared.has(packageName)) missing.add(packageName);
      const bare = specifier.startsWith("node:") ? specifier.slice(5) : specifier;
      if (specifier.startsWith("node:") || NODE_BUILTINS.has(bare)) unsupportedNode.push({ file: file.name, module: specifier });
    }
  }
  return { undeclared: [...missing], unsupportedNode };
}
