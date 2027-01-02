import { parse } from "@babel/parser";

/** Static relative imports only. Dynamic expressions and package aliases remain unresolved. */
export function scopedRelativeImports(source: string, path: string): string[] {
  if (!/\.[cm]?[jt]sx?$/i.test(path) || source.length > 500000) return [];
  try {
    const ast = parse(source, { sourceType: "unambiguous", plugins: /\.[jt]sx$/i.test(path) ? ["typescript", "jsx"] : ["typescript"] });
    const imports = new Set<string>();
    for (const node of ast.program.body) {
      if ((node.type === "ImportDeclaration" || node.type === "ExportNamedDeclaration" || node.type === "ExportAllDeclaration") &&
        node.source?.value.startsWith(".")) imports.add(node.source.value);
    }
    return [...imports];
  } catch { return []; }
}

export function resolveScopedImport(from: string, specifier: string, paths: ReadonlySet<string>): string | undefined {
  if (!specifier.startsWith(".") || /[\\?#\0]/.test(specifier)) return;
  const parts = from.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "." || !part) continue;
    if (part === "..") { if (!parts.length) return; parts.pop(); }
    else parts.push(part);
  }
  const base = parts.join("/");
  const extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css"];
  const stem = base.replace(/\.[cm]?js$/i, "");
  return [base, ...extensions.map(ext => base + ext), ...extensions.map(ext => stem + ext),
    ...extensions.map(ext => base + "/index" + ext)].find(path => paths.has(path));
}
