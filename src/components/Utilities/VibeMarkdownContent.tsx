import React from "react";
import { Marked, type Token, type Tokens } from "marked";

type Props = {
  content: string;
  onOpenFile?: (path: string) => void;
  canOpenFile?: (path: string) => boolean;
  renderCode: (code: string, language: string) => React.ReactNode;
};

const markdown = new Marked({
  gfm: true,
  extensions: [{
    name: "vibeDetails",
    level: "block",
    start(source) { return source.indexOf("<details>"); },
    tokenizer(source) {
      const match = /^ {0,3}<details>\s*<summary>([^<>]*)<\/summary>([\s\S]*?)<\/details>(?:\n|$)/i.exec(source);
      if (match) return { type: "vibeDetails", raw: match[0], summary: match[1], body: match[2] };
    },
  }],
});

const filePath = /^(?:\.\/?|[\w@.-]+\/)*[\w@.-]+\.[a-z\d]{1,12}(?::\d+(?::\d+)?)?$/i;
function safeUrl(value: string) {
  try {
    const url = new URL(value, typeof window === "undefined" ? "https://runium.invalid" : window.location.origin);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch { return undefined; }
}

export function VibeMarkdownContent({ content, onOpenFile, canOpenFile, renderCode }: Props) {
  const tokens = markdown.lexer(content);
  const render = (items: Token[], inline = false): React.ReactNode => items.map((token, index) => {
    const key = index;
    const nested = () => render(("tokens" in token ? token.tokens : undefined) ?? [], true);
    switch (token.type) {
      case "space": case "def": return null;
      case "text": {
        const text = token as Tokens.Text;
        return <React.Fragment key={key}>{text.tokens ? render(text.tokens, true) : text.text}</React.Fragment>;
      }
      case "escape": return <React.Fragment key={key}>{(token as Tokens.Escape).text}</React.Fragment>;
      case "paragraph": return <p key={key}>{nested()}</p>;
      case "heading": {
        const heading = token as Tokens.Heading;
        return React.createElement("h" + Math.max(1, Math.min(6, heading.depth)), { key }, nested());
      }
      case "strong": return <strong key={key}>{nested()}</strong>;
      case "em": return <em key={key}>{nested()}</em>;
      case "del": return <del key={key}>{nested()}</del>;
      case "br": return <br key={key}/>;
      case "hr": return <hr key={key}/>;
      case "blockquote": return <blockquote key={key}>{render((token as Tokens.Blockquote).tokens)}</blockquote>;
      case "codespan": {
        const text = (token as Tokens.Codespan).text;
        return onOpenFile && filePath.test(text) && (!canOpenFile || canOpenFile(text))
          ? <button key={key} type="button" className="rn-vibe-file-reference" onClick={() => onOpenFile(text)}><code>{text}</code></button>
          : <code key={key}>{text}</code>;
      }
      case "code": {
        const code = token as Tokens.Code;
        return <React.Fragment key={key}>{renderCode(code.text, (code.lang ?? "").split(/\s/)[0] ?? "")}</React.Fragment>;
      }
      case "link": {
        const link = token as Tokens.Link;
        if (onOpenFile && filePath.test(link.href) && (!canOpenFile || canOpenFile(link.href))) return <button key={key} type="button" className="rn-vibe-file-reference" onClick={() => onOpenFile(link.href)}>{nested()}</button>;
        const href = safeUrl(link.href);
        return href ? <a key={key} href={href} title={link.title ?? undefined} target="_blank" rel="noopener noreferrer">{nested()}</a> : <React.Fragment key={key}>{nested()}</React.Fragment>;
      }
      case "image": return <React.Fragment key={key}>{(token as Tokens.Image).text}</React.Fragment>;
      case "list": {
        const list = token as Tokens.List;
        const children = list.items.map((item, i) => <li key={i}>
          {item.task && <input type="checkbox" checked={!!item.checked} disabled aria-label={item.checked ? "Completed" : "Incomplete"}/>}
          {render(item.tokens)}
        </li>);
        return list.ordered ? <ol key={key} start={typeof list.start === "number" ? list.start : 1}>{children}</ol> : <ul key={key}>{children}</ul>;
      }
      case "table": {
        const table = token as Tokens.Table;
        return <div key={key} className="rn-vibe-table-wrap"><table><thead><tr>{table.header.map((cell, i) =>
          <th key={i} scope="col" style={{ textAlign: cell.align ?? undefined }}>{render(cell.tokens, true)}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c} style={{ textAlign: cell.align ?? undefined }}>{render(cell.tokens, true)}</td>)}</tr>)}</tbody>
        </table></div>;
      }
      case "vibeDetails": {
        const details = token as Tokens.Generic & { summary: string; body: string };
        return <details key={key} className="rn-vibe-markdown-details"><summary>{details.summary}</summary>
          <VibeMarkdownContent content={details.body} onOpenFile={onOpenFile} canOpenFile={canOpenFile} renderCode={renderCode}/>
        </details>;
      }
      case "html": return <React.Fragment key={key}>{(token as Tokens.HTML).text}</React.Fragment>;
      default: return <React.Fragment key={key}>{inline ? token.raw : token.raw.trim()}</React.Fragment>;
    }
  });
  return <div className="rn-vibe-markdown">{render(tokens)}</div>;
}
