export interface InlineMarkupBlock {
  tag: "div" | "script" | "style";
  language: string;
  opening: string;
  closing: string;
  content: string;
  start: number;
  end: number;
  contentLine: number;
  contentColumn: number;
}

interface HtmlTagToken {
  start: number;
  end: number;
  name: string;
  closing: boolean;
  opening: string;
}

const INLINE_LANGUAGES: Record<InlineMarkupBlock["tag"], Set<string>> = {
  div: new Set(["md", "markdown", "pug", "njk", "nunjucks"]),
  script: new Set(["ts", "typescript", "jsx", "tsx"]),
  style: new Set(["scss", "sass", "less", "styl", "stylus"]),
};

function nextTag(source: string, from: number): HtmlTagToken | null {
  let start = source.indexOf("<", from);
  while (start >= 0) {
    if (source.startsWith("<!--", start)) {
      const close = source.indexOf("-->", start + 4);
      start = source.indexOf("<", close < 0 ? source.length : close + 3);
      continue;
    }
    if (source.startsWith("<!", start) || source.startsWith("<?", start)) {
      const close = source.indexOf(">", start + 2);
      start = source.indexOf("<", close < 0 ? source.length : close + 1);
      continue;
    }
    let cursor = start + 1;
    let closing = false;
    if (source[cursor] === "/") { closing = true; cursor++; }
    while (/\s/.test(source[cursor] ?? "")) cursor++;
    const nameStart = cursor;
    while (/[A-Za-z0-9:-]/.test(source[cursor] ?? "")) cursor++;
    if (cursor === nameStart) { start = source.indexOf("<", start + 1); continue; }
    const name = source.slice(nameStart, cursor).toLowerCase();
    let quote = "";
    for (; cursor < source.length; cursor++) {
      const char = source[cursor]!;
      if (quote) { if (char === quote) quote = ""; continue; }
      if (char === "\"" || char === "'") { quote = char; continue; }
      if (char === ">") return { start, end: cursor + 1, name, closing, opening: source.slice(start, cursor + 1) };
    }
    return null;
  }
  return null;
}

function attributes(opening: string): Map<string, string> {
  const result = new Map<string, string>();
  const nameEnd = opening.match(/^<\s*[A-Za-z0-9:-]+/)?.[0].length ?? opening.length;
  const input = opening.slice(nameEnd, -1);
  const expression = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const match of input.matchAll(expression)) result.set(match[1]!.toLowerCase(), match[2] ?? match[3] ?? match[4] ?? "");
  return result;
}

function languageFor(tag: InlineMarkupBlock["tag"], opening: string): string | null {
  const values = attributes(opening);
  const declared = (values.get("lang") ?? "").toLowerCase();
  const typed = (values.get("type") ?? "").toLowerCase();
  const language = declared || (tag === "script" && typed === "text/typescript" ? "ts" : "");
  return INLINE_LANGUAGES[tag].has(language) ? language : null;
}

function contentPosition(source: string, offset: number): { line: number; column: number } {
  const prefix = source.slice(0, offset);
  const lastNewline = prefix.lastIndexOf("\n");
  return { line: prefix.split("\n").length, column: prefix.length - lastNewline };
}

function block(source: string, tag: InlineMarkupBlock["tag"], opening: string, closing: string, contentStart: number, contentEnd: number): InlineMarkupBlock | null {
  const language = languageFor(tag, opening);
  if (!language) return null;
  const position = contentPosition(source, contentStart);
  return {
    tag, language, opening, closing, content: source.slice(contentStart, contentEnd),
    start: contentStart - opening.length, end: contentEnd + closing.length,
    contentLine: position.line, contentColumn: position.column,
  };
}

/** Locate supported inline processor regions while preserving the authored source byte-for-byte. */
export function findInlineMarkupBlocks(source: string): InlineMarkupBlock[] {
  const blocks: InlineMarkupBlock[] = [];
  const divStack: { start: number; opening: string; contentStart: number; language: string | null }[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    const token = nextTag(source, cursor);
    if (!token) break;
    cursor = token.end;

    if (token.name === "script" || token.name === "style") {
      if (token.closing) continue;
      const closePattern = new RegExp(`<\\/\\s*${token.name}\\s*>`, "ig");
      closePattern.lastIndex = token.end;
      const close = closePattern.exec(source);
      if (!close) continue;
      const inline = block(source, token.name, token.opening, close[0], token.end, close.index);
      if (inline) blocks.push(inline);
      cursor = close.index + close[0].length;
      continue;
    }

    if (token.name !== "div") continue;
    if (!token.closing) {
      const insideProcessorBlock = divStack.some(item => item.language);
      divStack.push({ start: token.start, opening: token.opening, contentStart: token.end,
        language: insideProcessorBlock ? null : languageFor("div", token.opening) });
      continue;
    }

    const active = divStack.pop();
    if (!active) continue;
    if (!active.language) continue;
    const found = block(source, "div", active.opening, token.opening, active.contentStart, token.start);
    if (found) blocks.push(found);
  }
  if (divStack.some(item => item.language)) {
    const item = divStack.find(candidate => candidate.language)!;
    const position = contentPosition(source, item.start);
    throw new Error(`Inline ${item.language} block in HTML is missing its closing </div> (line ${position.line}, column ${position.column}).`);
  }
  return blocks.sort((left, right) => left.start - right.start);
}

export function withoutInlineLanguage(opening: string): string {
  return opening.replace(/\s+lang\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, "");
}

export function asInlineModule(opening: string, language: string): string {
  const withoutModuleMetadata = opening.replace(/\s+(?:lang|type|data-runium-inline-lang)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  const ending = withoutModuleMetadata.endsWith("/>") ? "/>" : ">";
  return withoutModuleMetadata.slice(0, -ending.length) + ` type="module" data-runium-inline-lang="${language}"` + ending;
}
