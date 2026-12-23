import { localContext, type LocalContext } from "./localCompletionProtocol";

export type ContextStrategy = "nearby" | "expression" | "declarations";
/** Bounded local heuristics for the private completion experiment. */
export function selectCompletionContext(source: string, cursor: number, language: string, strategy: ContextStrategy = "nearby", tokens = 256): LocalContext {
  const context = localContext(source, cursor, language, tokens);
  if (strategy === "nearby") return context;
  const lines = context.prefix.split("\n");
  const current = lines.pop() ?? "";
  const preceding = lines.slice(-12);
  if (strategy === "expression") {
    // Retain the current line and the nearest enclosing lines.
    context.prefix = [...preceding.slice(-2), current].join("\n");
    return context;
  }
  const identifiers = new Set((current.match(/[A-Za-z_$][\w$]*/g) ?? []).filter(x => x.length > 2));
  const relevant = preceding.filter(line => {
    const declaration = /\b(?:const|let|var|function|class|def|import|from|type|interface)\b/.test(line);
    return declaration && (line.match(/[A-Za-z_$][\w$]*/g) ?? []).some(word => identifiers.has(word));
  });
  context.prefix = [...relevant.slice(-4), ...preceding.slice(-1), current].join("\n");
  return context;
}
export function rankCompletionCandidates(prefix: string, candidates: readonly string[], suffix = "") {
  const fragment = prefix.match(/[A-Za-z_$][\w$]*$/)?.[0] ?? "";
  const member = /[\w$]\.\s*[\w$]*$/.test(prefix);
  const words = prefix.match(/[A-Za-z_$][\w$]*/g) ?? [];
  const last = new Map(words.map((word, i) => [word, i]));
  return [...new Set(candidates)].filter(c => c.startsWith(fragment) && !(suffix.startsWith(c) && !/[\w$]/.test(suffix[c.length] ?? "")) && c.length <= 100)
    .sort((a, b) => (member ? 0 : (last.get(b) ?? -1) - (last.get(a) ?? -1)) || a.length - b.length || a.localeCompare(b));
}
