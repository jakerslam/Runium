import type * as TypeScript from "typescript";
import type { TypeScriptProjectFile } from "../components/Utilities/codeStudioTypeScriptService";

export type ArchitectureEdge = {
  from: string; to?: string; specifier: string; kind: "import" | "export" | "dynamic" | "require";
  line: number; resolution: "project" | "package" | "unresolved" | "dynamic";
};
export type ArchitectureInspection = {
  file: string; dependencies: ArchitectureEdge[]; dependents: ArchitectureEdge[];
  cycles: string[][]; filesAnalyzed: number; truncated: boolean; entry?: string;
};

/** Analyze literal source relationships with the language service's module resolver. */
export function inspectStudioArchitecture(
  ts: typeof TypeScript, files: TypeScriptProjectFile[], selected: string,
  resolve: (specifier: string, from: string) => string | undefined, entry?: string,
): ArchitectureInspection {
  const sources = files.filter(file => /\.[cm]?[jt]sx?$/i.test(file.name) && !file.name.startsWith("node_modules/") && !file.content.startsWith("data:"));
  const names = new Set(sources.map(file => file.name));
  const edges: ArchitectureEdge[] = [];
  let truncated = sources.length > 3000;
  for (const file of sources.slice(0, 3000)) {
    const tree = ts.createSourceFile(file.name, file.content, ts.ScriptTarget.Latest, true);
    const add = (node: TypeScript.Node, literal: TypeScript.Node | undefined, kind: ArchitectureEdge["kind"]) => {
      if (edges.length >= 30000) { truncated = true; return; }
      const specifier = literal && ts.isStringLiteralLike(literal) ? literal.text : "";
      const resolved = specifier ? resolve(specifier, file.name) : undefined;
      const to = resolved && names.has(resolved) ? resolved : undefined;
      const resolution = !specifier ? "dynamic" : to ? "project" : !specifier.startsWith(".") && !specifier.startsWith("/") && !resolved ? "package" : "unresolved";
      edges.push({ from: file.name, ...(to ? { to } : {}), specifier, kind, resolution, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1 });
    };
    const visit = (node: TypeScript.Node) => {
      if (ts.isImportDeclaration(node)) add(node, node.moduleSpecifier, "import");
      else if (ts.isExportDeclaration(node) && node.moduleSpecifier) add(node, node.moduleSpecifier, "export");
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node, node.arguments[0], "dynamic");
      else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "require") add(node, node.arguments[0], "require");
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  const allDependencies = edges.filter(edge => edge.from === selected);
  const allDependents = edges.filter(edge => edge.to === selected);
  const dependencies = allDependencies.slice(0, 200), dependents = allDependents.slice(0, 200);
  truncated ||= allDependencies.length > 200 || allDependents.length > 200;
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) if (edge.to) {
    const targets = adjacency.get(edge.from) ?? [];
    targets.push(edge.to); adjacency.set(edge.from, targets);
  }
  const cycles: string[][] = [];
  for (const next of new Set(dependencies.flatMap(edge => edge.to ? [edge.to] : []))) {
    const queue = [next], parents = new Map<string, string | null>([[next, null]]);
    for (let index = 0; index < queue.length && index < 3000; index++) {
      const last = queue[index]!;
      if (last === selected) {
        const path = [last];
        let parent = parents.get(last);
        while (parent) { path.unshift(parent); parent = parents.get(parent); }
        cycles.push([selected, ...path]); break;
      }
      for (const target of adjacency.get(last) ?? []) if (!parents.has(target)) { parents.set(target, last); queue.push(target); }
    }
  }
  return { file: selected, dependencies, dependents, cycles, filesAnalyzed: Math.min(sources.length, 3000), truncated, entry };
}
