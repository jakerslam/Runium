export type Language = "html" | "css" | "js";
export type Structure = { label: string; category: string; languages: Language[]; template: string };
export const structures: Structure[] = [
  { label: "Form", category: "Structure", languages: ["html"], template: '<form>\n  <label>«Name» <input name="«name»"></label>\n  <button type="submit">«Submit»</button>\n</form>' },
  { label: "Element", category: "Structure", languages: ["html"], template: '<«div»>«text»</div>' },
  { label: "Attribute", category: "Expressions", languages: ["html"], template: ' «class»="«value»"' },
  { label: "Declaration", category: "Structure", languages: ["css"], template: '«color»: «red»;' },
  { label: "Rule", category: "Structure", languages: ["css"], template: '«.card» {\n  «color»: «red»;\n}' },
  { label: "Variable", category: "Structure", languages: ["js"], template: 'const «name» = «value»;' },
  { label: "If/else", category: "Structure", languages: ["js"], template: 'if («condition») {\n  «action»\n} else {\n  «fallback»\n}' },
  { label: "Loop", category: "Structure", languages: ["js"], template: 'for (const «item» of «items») {\n  «action»\n}' },
  { label: "Function", category: "Structure", languages: ["js"], template: 'function «name»(«args») {\n  «body»\n}' },
  ...["(", "[", "{", '"', "'", "=", ";", ":", "<", ">", "=>", "&&", "||", "+"].map(symbol => ({
    label: symbol, category: "Symbols", languages: ["html", "css", "js"] as Language[],
    template: ({ "(": "(«»)", "[": "[«»]", "{": "{«»}", '"': '"«»"', "'": "'«»'" } as Record<string, string>)[symbol] ?? symbol
  }))
];
export function expandTemplate(template: string) {
  let insert = "";
  const stops: { from: number; to: number }[] = [];
  let previous = 0;
  for (const match of template.matchAll(/«([^»]*)»/g)) {
    insert += template.slice(previous, match.index);
    const from = insert.length;
    insert += match[1];
    stops.push({ from, to: insert.length });
    previous = match.index + match[0].length;
  }
  return { insert: insert + template.slice(previous), stops };
}
