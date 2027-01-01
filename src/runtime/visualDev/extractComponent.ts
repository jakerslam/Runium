import { parse } from "@babel/parser";
import type { Node } from "@babel/types";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { studioProjectRevisionId } from "../codeStudioRevision";
import type { VisualRef } from "./html";
import { mapVisualJsx } from "./jsx";
import { applyVisualEdits, type VisualOperation } from "./operations";

/** Extract a static native JSX subtree into a named export in its existing module. */
export async function planVisualExtractComponent(project: SandboxProject, ref: VisualRef, name: string): Promise<VisualOperation> {
  const revision = await studioProjectRevisionId(project);
  if (ref.projectId !== project.id || ref.revision !== revision) throw new Error("Project revision changed; select again.");
  const file = project.files.find(f => f.id === ref.fileId && f.name === ref.path && !f.unloaded);
  if (!file || ref.syntax !== "jsx" || !/\.[jt]sx$/i.test(file.name)) throw new Error("Select a native JSX element.");
  if (!/^[A-Z][A-Za-z0-9]{0,63}$/.test(name) || new RegExp("\\b" + name + "\\b").test(file.content))
    throw new Error("Choose an unused PascalCase component name.");
  const ast = parse(file.content, { sourceType: "unambiguous", plugins: ["jsx", ...(file.name.endsWith(".tsx") ? ["typescript" as const] : [])] });
  if (ast.program.sourceType !== "module" || ast.program.directives.some(d => d.value.value === "use server") ||
    /(?:^|\/)(?:app|pages)\/(?:.*\/)?(?:page|layout|route|template|loading|error|not-found|default|global-error|middleware)\.[jt]sx?$/i.test(file.name))
    throw new Error("This module does not support additional component exports.");
  const mapped = mapVisualJsx(file.content, file.name, file.id, ref, Number(ref.key));
  const entry = [...mapped.entries.values()].find(e => e.ref.start === ref.start && e.ref.tag === ref.tag);
  if (!entry) throw new Error("JSX source mapping changed.");
  // Custom components may clone children and inject props or refs. Replacing a
  // child with a new component would lose those injected values.
  let unsafeAncestor = false;
  const inspect = (node: Node, restricted = false) => {
    if (node.start === entry.node.start && node.type === "JSXElement") {
      unsafeAncestor = restricted;
      return;
    }
    let next = restricted;
    if (node.type === "JSXFragment") next = true;
    if (node.type === "JSXElement") {
      const tag = node.openingElement.name;
      if (tag.type !== "JSXIdentifier" || !/^[a-z][a-z0-9]*$/.test(tag.name)) next = true;
    }
    for (const [key, child] of Object.entries(node)) {
      if (["loc", "extra", "leadingComments", "trailingComments", "innerComments", "comments", "tokens"].includes(key)) continue;
      if (Array.isArray(child)) child.forEach(item => { if (item && typeof item.type === "string") inspect(item as Node, next); });
      else if (child && typeof child === "object" && "type" in child) inspect(child as Node, next);
    }
  };
  inspect(ast);
  if (unsafeAncestor) throw new Error("Children of custom components or fragments cannot be extracted safely.");
  const check = (node: Node): boolean => {
    if (node.type === "JSXText") return true;
    if (node.type !== "JSXElement") return false;
    const opening = node.openingElement;
    if (opening.name.type !== "JSXIdentifier" || !/^[a-z][a-z0-9]*$/.test(opening.name.name) ||
      ["script", "style", "iframe", "template", "svg"].includes(opening.name.name)) return false;
    if (opening.attributes.some(a => a.type !== "JSXAttribute" || a.name.type !== "JSXIdentifier" ||
      /^(?:on|ref$|key$|dangerouslySetInnerHTML$)/i.test(a.name.name) ||
      (a.value != null && a.value.type !== "StringLiteral"))) return false;
    return node.children.every(check);
  };
  if (!check(entry.node)) throw new Error("Only static native JSX without expressions, events or refs can be extracted.");
  const fragment = file.content.slice(entry.ref.start, entry.ref.end);
  if (fragment.length > 20000) throw new Error("Component exceeds the extraction limit.");
  const edits = [
    { fileId: file.id, start: entry.ref.start, end: entry.ref.end, expected: fragment, replacement: "<" + name + " />" },
    { fileId: file.id, start: file.content.length, end: file.content.length, expected: "",
      replacement: "\n\nexport function " + name + "() {\n  return (" + fragment + ");\n}\n" }
  ];
  const candidate = applyVisualEdits(project, edits);
  mapVisualJsx(candidate.files.find(f => f.id === file.id)!.content, file.name, file.id, ref, Number(ref.key));
  return { id: crypto.randomUUID(), projectId: project.id, baseRevision: revision, origin: "visual-dev",
    description: "Extract " + name + " component", edits,
    impact: "Creates a reusable named export in " + file.name + " and replaces this element with an instance." };
}
