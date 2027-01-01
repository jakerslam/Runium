import { parse } from "@babel/parser";
import type { Node, JSXElement, FunctionDeclaration, VariableDeclarator } from "@babel/types";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";

export type VisualComponent = {
  name: string; fileId: string; path: string; start: number; end: number;
  exportName: string; usages: { fileId: string; path: string; start: number; end: number }[];
};
const isSource = (path: string) => /\.[jt]sx$/i.test(path);
const range = (node: Node) => ({ start: node.start ?? 0, end: node.end ?? 0 });
function walk(node: Node, visit: (node: Node) => void, depth = 0) {
  if (depth > 200) throw new Error("Component source exceeds nesting limit.");
  visit(node);
  for (const [key, child] of Object.entries(node)) {
    if (["loc", "extra", "comments", "leadingComments", "trailingComments", "innerComments", "tokens"].includes(key)) continue;
    if (Array.isArray(child)) child.forEach(item => { if (item && typeof item.type === "string") walk(item as Node, visit, depth + 1); });
    else if (child && typeof child === "object" && "type" in child) walk(child as Node, visit, depth + 1);
  }
}
function rendersJsx(node: FunctionDeclaration | VariableDeclarator) {
  let found = false;
  walk(node, child => { if (child.type === "JSXElement" || child.type === "JSXFragment") found = true; });
  return found;
}
function resolveImport(from: string, specifier: string, paths: string[]) {
  if (!specifier.startsWith(".")) return undefined;
  const parts = from.split("/").slice(0, -1);
  for (const part of specifier.split("/")) {
    if (part === "." || !part) continue;
    if (part === "..") { if (!parts.length) return undefined; parts.pop(); }
    else parts.push(part);
  }
  const base = parts.join("/");
  const options = [base, ...[".tsx", ".jsx", ".ts", ".js", "/index.tsx", "/index.jsx"].map(ext => base + ext)];
  const matches = paths.filter(path => options.includes(path));
  return matches.length === 1 ? matches[0] : undefined;
}

/** Read-only discovery of exported React candidates and statically imported JSX usages.
 * Runtime-generated elements, aliases through barrels and dynamic imports are not inferred.
 */
export function visualComponents(project: SandboxProject): VisualComponent[] {
  const files = project.files.filter(f => !f.unloaded && isSource(f.name) && f.content.length <= 500_000);
  const parsed = files.flatMap(file => {
    try {
      const ast = parse(file.content, { sourceType: "unambiguous", plugins: ["jsx", ...(file.name.endsWith(".tsx") ? ["typescript" as const] : [])] });
      return [{ file, ast }];
    } catch { return []; }
  });
  const components: VisualComponent[] = [];
  for (const { file, ast } of parsed) {
    const declarations = new Map<string, FunctionDeclaration | VariableDeclarator>();
    for (const statement of ast.program.body) {
      const declaration = statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration" ? statement.declaration : statement;
      if (declaration?.type === "FunctionDeclaration" && declaration.id && /^[A-Z]/.test(declaration.id.name))
        declarations.set(declaration.id.name, declaration);
      if (declaration?.type === "VariableDeclaration") for (const item of declaration.declarations) {
        if (item.id.type === "Identifier" && /^[A-Z]/.test(item.id.name) &&
          (item.init?.type === "ArrowFunctionExpression" || item.init?.type === "FunctionExpression")) declarations.set(item.id.name, item);
      }
    }
    const add = (name: string, exportName: string) => {
      const node = declarations.get(name);
      if (node && rendersJsx(node) && !components.some(c => c.fileId === file.id && c.exportName === exportName))
        components.push({ name, exportName, fileId: file.id, path: file.name, ...range(node), usages: [] });
    };
    for (const statement of ast.program.body) {
      if (statement.type === "ExportNamedDeclaration") {
        const decl = statement.declaration;
        if (decl?.type === "FunctionDeclaration" && decl.id) add(decl.id.name, decl.id.name);
        if (decl?.type === "VariableDeclaration") for (const item of decl.declarations) if (item.id.type === "Identifier") add(item.id.name, item.id.name);
        if (!statement.source) for (const spec of statement.specifiers)
          if (spec.type === "ExportSpecifier" && spec.exported.type === "Identifier") add(spec.local.name, spec.exported.name);
      }
      if (statement.type === "ExportDefaultDeclaration") {
        const decl = statement.declaration;
        if (decl.type === "Identifier") add(decl.name, "default");
        if (decl.type === "FunctionDeclaration" && decl.id) add(decl.id.name, "default");
      }
    }
  }
  for (const { file, ast } of parsed) {
    const imports = new Map<string, VisualComponent>();
    for (const statement of ast.program.body) {
      if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue;
      const path = resolveImport(file.name, statement.source.value, files.map(f => f.name));
      if (!path) continue;
      for (const spec of statement.specifiers) {
        const exportName = spec.type === "ImportDefaultSpecifier" ? "default" :
          spec.type === "ImportSpecifier" && spec.importKind !== "type" && spec.imported.type === "Identifier" ? spec.imported.name : "";
        const component = components.find(c => c.path === path && c.exportName === exportName);
        if (component) imports.set(spec.local.name, component);
      }
    }
    walk(ast, node => {
      if (node.type !== "JSXElement") return;
      const name: JSXElement["openingElement"]["name"] = node.openingElement.name;
      if (name.type !== "JSXIdentifier") return;
      imports.get(name.name)?.usages.push({ fileId: file.id, path: file.name, ...range(node) });
    });
  }
  return components;
}
