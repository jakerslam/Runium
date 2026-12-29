import { parse } from "@babel/parser";
import type { JSXElement, Node } from "@babel/types";
import type { SandboxProject } from "../../components/Utilities/codePlaygroundHelpers";
import { VISUAL_ATTRIBUTE, type VisualRef } from "./html";
import { visualProperties } from "./properties";
import type { SourceEdit, VisualRequest } from "./operations";

type Context = Pick<VisualRef, "projectId" | "revision" | "buildId">;
type JsxEntry = { ref: VisualRef; node: JSXElement };
const range = (node: { start?: number | null; end?: number | null }) => {
  if (node.start == null || node.end == null) throw new Error("Missing JSX source location.");
  return { start: node.start, end: node.end };
};

/** Map native JSX elements only. Components and expression output retain read only runtime rows. */
export function mapVisualJsx(source: string, path: string, fileId: string, context: Context, firstKey: number) {
  if (source.length > 500000) throw new Error("JSX exceeds visual mapping limit.");
  const ast = parse(source, { sourceType: "unambiguous", plugins: ["jsx", ...(path.endsWith(".tsx") ? ["typescript" as const] : [])] });
  const entries = new Map<string, JsxEntry>();
  const inserts: { offset: number; key: string }[] = [];
  const visit = (node: Node, parent?: VisualRef, depth = 0) => {
    if (depth > 256 || entries.size >= 5000) throw new Error("JSX exceeds visual mapping limits.");
    let next = parent;
    if (node.type === "JSXElement") {
      const opening = node.openingElement;
      const name = opening.name;
      const safe = name.type === "JSXIdentifier" && /^[a-z][a-z0-9]*$/.test(name.name) &&
        !["script", "style", "iframe", "template", "svg"].includes(name.name) &&
        !opening.attributes.some(a => a.type === "JSXSpreadAttribute" || a.name.type !== "JSXIdentifier" || a.name.name === VISUAL_ATTRIBUTE);
      if (safe && name.type === "JSXIdentifier") {
        const key = String(firstKey + entries.size);
        const attrs: VisualRef["attributes"] = {};
        const values: Record<string, string> = {};
        for (const attr of opening.attributes) {
          if (attr.type !== "JSXAttribute" || attr.name.type !== "JSXIdentifier") continue;
          const prop = attr.name.name === "className" ? "class" : attr.name.name;
          attrs[prop] = range(attr);
          if (attr.value?.type === "StringLiteral") values[prop] = attr.value.value;
        }
        const loc = range(node), open = range(opening);
        const ref: VisualRef = { ...context, syntax: "jsx", fileId, path, key, tag: name.name, ...loc,
          startTagEnd: open.end, endTagStart: node.closingElement ? range(node.closingElement).start : undefined,
          attributeValues: values, attributes: attrs, parent: parent?.key, children: [] };
        if (node.children.length === 1 && node.children[0]?.type === "JSXText" && node.children[0].value.trim() && !/[\r\n]/.test(node.children[0].value))
          ref.text = range(node.children[0]);
        entries.set(key, { ref, node });
        parent?.children.push(key);
        inserts.push({ offset: opening.end! - (opening.selfClosing ? 2 : 1), key });
        next = ref;
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (["loc", "extra", "leadingComments", "trailingComments", "innerComments", "comments", "tokens"].includes(key)) continue;
      if (Array.isArray(child)) child.forEach(item => { if (item && typeof item.type === "string") visit(item as Node, next, depth + 1); });
      else if (child && typeof child === "object" && "type" in child) visit(child as Node, next, depth + 1);
    }
  };
  visit(ast);
  let instrumented = source;
  for (const item of inserts.sort((a,b) => b.offset - a.offset))
    instrumented = instrumented.slice(0, item.offset) + ' ' + VISUAL_ATTRIBUTE + '="' + item.key + '"' + instrumented.slice(item.offset);
  return { entries, instrumented };
}

const escapeJsx = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
const camel = (value: string) => value.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
export function planJsxEdit(source: string, ref: VisualRef, request: VisualRequest): SourceEdit[] {
  const mapped = mapVisualJsx(source, ref.path, ref.fileId, ref, Number(ref.key));
  const entry = [...mapped.entries.values()].find(e => e.ref.start === ref.start && e.ref.tag === ref.tag);
  if (!entry) throw new Error("JSX source mapping changed.");
  const { node, ref: target } = entry;
  const edit = (start: number, end: number, replacement: string): SourceEdit => ({ fileId: ref.fileId, start, end, expected: source.slice(start, end), replacement });
  if (request.kind === "text" && target.text && request.value.length <= 10000) {
    const raw = source.slice(target.text.start, target.text.end);
    const leading = /^\s*/.exec(raw)?.[0] ?? "", trailing = /\s*$/.exec(raw)?.[0] ?? "";
    return [edit(target.text.start, target.text.end, leading + escapeJsx(request.value.trim()) + trailing)];
  }
  if (request.kind === "attribute") {
    const name = request.name === "class" ? "className" : request.name;
    const attr = node.openingElement.attributes.find(a => a.type === "JSXAttribute" && a.name.type === "JSXIdentifier" && a.name.name === name);
    if (attr && (attr.type !== "JSXAttribute" || attr.value?.type !== "StringLiteral")) throw new Error("Dynamic JSX attributes are read only.");
    if (attr) {
      const loc = range(attr);
      return [edit(loc.start, loc.end, request.value === null ? "" : name + '="' + escapeJsx(request.value).replace(/"/g, "&quot;") + '"')];
    }
    if (request.value !== null) {
      const pos = target.startTagEnd - (node.openingElement.selfClosing ? 2 : 1);
      return [edit(pos, pos, " " + name + '="' + escapeJsx(request.value).replace(/"/g, "&quot;") + '"')];
    }
  }
  if (request.kind === "inline") {
    if (!(visualProperties as readonly string[]).includes(request.property) || !request.value || request.value.length > 150 ||
      /[;{}<>"'&]|\/\*|var\s*\(/i.test(request.value) || typeof CSS !== "undefined" && !CSS.supports(request.property, request.value))
      throw new Error("Unsupported CSS value.");
    const style = node.openingElement.attributes.find(a => a.type === "JSXAttribute" && a.name.type === "JSXIdentifier" && a.name.name === "style");
    const property = camel(request.property);
    const literal = JSON.stringify(request.value);
    if (!style) {
      const pos = target.startTagEnd - (node.openingElement.selfClosing ? 2 : 1);
      return [edit(pos, pos, " style={{ " + property + ": " + literal + " }}")];
    }
    if (style.type !== "JSXAttribute" || style.value?.type !== "JSXExpressionContainer" || style.value.expression.type !== "ObjectExpression")
      throw new Error("Dynamic JSX styles are read only.");
    const object = style.value.expression;
    if (object.properties.some(p => p.type !== "ObjectProperty" || p.computed || p.key.type !== "Identifier" && p.key.type !== "StringLiteral"))
      throw new Error("JSX style spreads and computed keys are read only.");
    const matches = object.properties.filter(p => p.type === "ObjectProperty" && (p.key.type === "Identifier" ? p.key.name : p.key.type === "StringLiteral" ? p.key.value : "") === property);
    if (matches.length > 1) throw new Error("Ambiguous JSX style.");
    const match = matches[0];
    if (match?.type === "ObjectProperty") {
      if (match.value.type !== "StringLiteral" && match.value.type !== "NumericLiteral") throw new Error("Dynamic JSX style is read only.");
      const loc = range(match.value);
      return [edit(loc.start, loc.end, literal)];
    }
    const end = range(object).end - 1;
    const last = object.properties.at(-1);
    const trailing = last ? source.slice(range(last).end, end) : "";
    return [edit(end, end, (last && !trailing.includes(",") ? "," : "") + " " + property + ": " + literal + " ")];
  }
  throw new Error("This JSX operation is not supported.");
}
