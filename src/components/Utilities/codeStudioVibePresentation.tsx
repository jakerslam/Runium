import React from "react";
import { cssLanguage } from "@codemirror/lang-css";
import { htmlLanguage } from "@codemirror/lang-html";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { pythonLanguage } from "@codemirror/lang-python";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import type { SandboxProject } from "./codePlaygroundHelpers";

export type VibeMessage = { role: "user" | "assistant"; content: string; time: number };
export type VibeThread = { id: string; title: string; updatedAt: number; messages: VibeMessage[] };
export type VibeProposal = {
  op: "write" | "delete" | "rename" | "package-add" | "package-remove";
  path: string;
  to?: string;
  packageName?: string;
  before: string;
  beforeExists: boolean;
  content?: string;
};

export function isProtectedVibePath(path: string) {
  const parts = path.toLowerCase().split(/[\\/]/);
  const base = parts.at(-1) ?? "";
  return parts.some(part => part === ".env" || part.startsWith(".env.") || part.endsWith(".env") || part === "secrets" || part === "credentials") ||
    /(?:^|[._-])(secret|credential|token|private)(?:[._-]|$)/i.test(base) ||
    /^(?:id_rsa|id_ed25519|authorized_keys)$/i.test(base) ||
    /\.(?:pem|key|p12|pfx|crt|png|jpe?g|gif|webp|ico|pdf|zip|woff2?|ttf|otf|mp[34]|webm)$/i.test(base);
}

export function safeContextFile(file: SandboxProject["files"][number]) {
  if (isProtectedVibePath(file.name) || file.content.length > 100_000) return false;
  if (/^data:/i.test(file.content.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(file.content)) return false;
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_-]?key|secret[_-]?key|access[_-]?token)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/i.test(file.content)) return false;
  return true;
}

export function normalizeThread(value: unknown): VibeThread | null {
  if (!value || typeof value !== "object") return null;
  const thread = value as Partial<VibeThread> & { messages?: unknown };
  if (!Array.isArray(thread.messages)) return null;
  const messages = thread.messages.filter((item): item is VibeMessage => !!item && typeof item === "object" &&
    ((item as VibeMessage).role === "user" || (item as VibeMessage).role === "assistant") &&
    typeof (item as VibeMessage).content === "string" && typeof (item as VibeMessage).time === "number");
  return {
    id: typeof thread.id === "string" ? thread.id : crypto.randomUUID(),
    title: typeof thread.title === "string" && thread.title.trim() ? thread.title : "New conversation",
    updatedAt: typeof thread.updatedAt === "number" ? thread.updatedAt : Date.now(),
    messages,
  };
}

export function readVibeProposals(text: string, project: SandboxProject): VibeProposal[] {
  const match = text.match(/\{\s*"changes"\s*:\s*\[[\s\S]*?\]\s*\}/g)?.at(-1);
  if (!match) return [];
  const parsed: unknown = JSON.parse(match);
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { changes?: unknown }).changes)) return [];
  return (parsed as { changes: unknown[] }).changes.map(item => {
    if (!item || typeof item !== "object") throw new Error("The response included an invalid file proposal.");
    const change = item as { op?: unknown; path?: unknown; to?: unknown; content?: unknown; packageName?: unknown };
    const op = typeof change.op === "string" ? change.op : "write";
    if (op === "package-add" || op === "package-remove") {
      if (typeof change.packageName !== "string" || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(change.packageName)) throw new Error("The proposal contained an invalid dependency name.");
      return { op, path: "package:" + change.packageName, packageName: change.packageName, before: project.packages.includes(change.packageName) ? "present" : "absent", beforeExists: project.packages.includes(change.packageName) };
    }
    const validPath = (path: unknown): path is string => typeof path === "string" && !!path.trim() && !path.startsWith("/") && !path.split("/").includes("..") && !path.includes("\\") && !isProtectedVibePath(path);
    if (!validPath(change.path) || !["write", "delete", "rename"].includes(op)) throw new Error("The proposal contained an invalid operation or protected path.");
    if (op === "write" && typeof change.content !== "string") throw new Error("A file write needs complete file contents.");
    if (op === "rename" && (!validPath(change.to) || change.to === change.path)) throw new Error("A file rename needs a distinct safe destination path.");
    if (change.content !== undefined && typeof change.content !== "string") throw new Error("The proposal contained an invalid file body.");
    if (typeof change.content === "string" && /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_-]?key|secret[_-]?key|access[_-]?token)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/i.test(change.content)) throw new Error("The proposal included credential-like content and was blocked.");
    const current = project.files.find(file => file.name === change.path);
    if (op !== "write" && !current) throw new Error("A delete or rename proposal must refer to an existing file.");
    return { op: op as VibeProposal["op"], path: change.path, to: typeof change.to === "string" ? change.to : undefined, content: typeof change.content === "string" ? change.content : undefined, before: current?.content ?? "", beforeExists: !!current };
  });
}

export function lineDelta(before: string, after: string) {
  const oldLines = before ? before.split("\n") : [];
  const newLines = after ? after.split("\n") : [];
  if (oldLines.length * newLines.length > 1_000_000) {
    const changed = Math.max(oldLines.length, newLines.length) - oldLines.filter((line, i) => line === newLines[i]).length;
    return { added: Math.max(0, changed), removed: Math.max(0, changed), approximate: true };
  }
  const table = Array.from({ length: oldLines.length + 1 }, () => new Uint32Array(newLines.length + 1));
  for (let i = oldLines.length - 1; i >= 0; i--) for (let j = newLines.length - 1; j >= 0; j--)
    table[i]![j] = oldLines[i] === newLines[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  let i = 0; let j = 0; let added = 0; let removed = 0;
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) { i++; j++; }
    else if (j < newLines.length && (i === oldLines.length || table[i]![j + 1]! >= table[i + 1]![j]!)) { added++; j++; }
    else { removed++; i++; }
  }
  return { added, removed, approximate: false };
}

export function proposalLineDelta(proposal: VibeProposal) {
  if (proposal.op === "package-add") return { added: 1, removed: 0, approximate: false };
  if (proposal.op === "package-remove") return { added: 0, removed: 1, approximate: false };
  if (proposal.op === "rename") return { added: 0, removed: 0, approximate: false };
  return lineDelta(proposal.before, proposal.op === "delete" ? "" : proposal.content ?? "");
}

export type VibeDiffRow = { kind: "context" | "added" | "removed" | "skip"; text: string; beforeLine?: number; afterLine?: number; skipped?: number };
export function proposalDiffRows(proposal: VibeProposal) {
  if (proposal.op === "package-add" || proposal.op === "package-remove" || proposal.op === "rename") return { rows: [] as VibeDiffRow[], approximate: false };
  return lineDiffRows(proposal.before, proposal.op === "delete" ? "" : proposal.content ?? "");
}
function lineDiffRows(before: string, after: string) {
  const oldLines = before ? before.split("\n") : [];
  const newLines = after ? after.split("\n") : [];
  const full: VibeDiffRow[] = [];
  if (oldLines.length * newLines.length > 1_000_000) {
    const oldLimit = Math.min(oldLines.length, 180);
    const newLimit = Math.min(newLines.length, 180);
    for (let i = 0; i < oldLimit; i++) full.push({ kind: "removed", text: oldLines[i]!, beforeLine: i + 1 });
    if (oldLines.length > oldLimit) full.push({ kind: "skip", text: "", skipped: oldLines.length - oldLimit });
    for (let i = 0; i < newLimit; i++) full.push({ kind: "added", text: newLines[i]!, afterLine: i + 1 });
    if (newLines.length > newLimit) full.push({ kind: "skip", text: "", skipped: newLines.length - newLimit });
    return { rows: full, approximate: true };
  }
  const table = Array.from({ length: oldLines.length + 1 }, () => new Uint32Array(newLines.length + 1));
  for (let i = oldLines.length - 1; i >= 0; i--) for (let j = newLines.length - 1; j >= 0; j--)
    table[i]![j] = oldLines[i] === newLines[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  let i = 0; let j = 0;
  while (i < oldLines.length || j < newLines.length) {
    if (i < oldLines.length && j < newLines.length && oldLines[i] === newLines[j]) {
      full.push({ kind: "context", text: oldLines[i]!, beforeLine: i + 1, afterLine: j + 1 }); i++; j++;
    } else if (j < newLines.length && (i === oldLines.length || table[i]![j + 1]! > table[i + 1]![j]!)) {
      full.push({ kind: "added", text: newLines[j]!, afterLine: j + 1 }); j++;
    } else {
      full.push({ kind: "removed", text: oldLines[i]!, beforeLine: i + 1 }); i++;
    }
  }
  const visible = new Set<number>();
  full.forEach((row, index) => { if (row.kind !== "context") for (let offset = -3; offset <= 3; offset++) if (index + offset >= 0 && index + offset < full.length) visible.add(index + offset); });
  if (!visible.size) return { rows: full.slice(0, 12), approximate: false };
  const rows: VibeDiffRow[] = []; let hidden = 0;
  full.forEach((row, index) => {
    if (!visible.has(index)) { hidden++; return; }
    if (hidden) rows.push({ kind: "skip", text: "", skipped: hidden }), hidden = 0;
    rows.push(row);
  });
  if (hidden) rows.push({ kind: "skip", text: "", skipped: hidden });
  return { rows, approximate: false };
}

function highlighted(content: string, language: string) {
  const selected = language === "python" || language === "py" ? pythonLanguage :
    language === "css" ? cssLanguage :
    language === "html" || language === "xml" ? htmlLanguage :
    ["js", "javascript", "jsx", "ts", "typescript", "tsx", "json"].includes(language.toLowerCase()) ? javascriptLanguage : null;
  if (!selected || content.length > 20_000) return <code>{content}</code>;
  const ranges: { from: number; to: number; className: string }[] = [];
  highlightTree(selected.parser.parse(content), classHighlighter, (from, to, className) => ranges.push({ from, to, className }));
  if (!ranges.length) return <code>{content}</code>;
  const nodes: React.ReactNode[] = []; let position = 0;
  for (const range of ranges) {
    if (range.from > position) nodes.push(content.slice(position, range.from));
    nodes.push(<span className={range.className} key={range.from}>{content.slice(range.from, range.to)}</span>);
    position = range.to;
  }
  if (position < content.length) nodes.push(content.slice(position));
  return <code>{nodes}</code>;
}

function inlineMarkdown(text: string, key: string): React.ReactNode[] {
  const result: React.ReactNode[] = [];
  const pattern = /(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  let cursor = 0; let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) result.push(text.slice(cursor, match.index));
    const token = match[0];
    if (token.charCodeAt(0) === 96) result.push(<code key={key + ":" + match.index}>{token.slice(1, -1)}</code>);
    else if (token.startsWith("**")) result.push(<strong key={key + ":" + match.index}>{token.slice(2, -2)}</strong>);
    else if (token.startsWith("*")) result.push(<em key={key + ":" + match.index}>{token.slice(1, -1)}</em>);
    else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        let url = "";
        try { const parsed = new URL(link[2]!, window.location.origin); if (parsed.protocol === "https:" || parsed.protocol === "http:") url = parsed.href; } catch { /* Unsafe or relative links stay text. */ }
        result.push(url ? <a href={url} target="_blank" rel="noopener noreferrer" key={key + ":" + match.index}>{link[1]}</a> : link[1]);
      }
    }
    cursor = pattern.lastIndex;
  }
  if (cursor < text.length) result.push(text.slice(cursor));
  return result;
}

export function VibeMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = []; let paragraph: string[] = []; let list: string[] = [];
  const flushParagraph = (key: string) => { if (paragraph.length) blocks.push(<p key={key}>{inlineMarkdown(paragraph.join(" "), key)}</p>); paragraph = []; };
  const flushList = (key: string) => { if (list.length) blocks.push(<ul key={key}>{list.map((item, i) => <li key={key + ":" + i}>{inlineMarkdown(item, key + ":" + i)}</li>)}</ul>); list = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.startsWith(String.fromCharCode(96).repeat(3))) {
      flushParagraph("p" + i); flushList("l" + i);
      const language = line.slice(3).trim().split(/\s/)[0] ?? "";
      const code: string[] = []; i++;
      while (i < lines.length && !lines[i]!.startsWith(String.fromCharCode(96).repeat(3))) { code.push(lines[i]!); i++; }
      blocks.push(<pre className="rn-vibe-code" key={"code" + i}>{highlighted(code.join("\n"), language)}</pre>);
    } else if (!line.trim()) { flushParagraph("p" + i); flushList("l" + i); }
    else if (/^\s*[-*]\s+/.test(line)) { flushParagraph("p" + i); list.push(line.replace(/^\s*[-*]\s+/, "")); }
    else {
      flushList("l" + i);
      const heading = line.match(/^(#{1,3})\s+(.*)$/);
      if (heading) { flushParagraph("p" + i); const tag = ("h" + heading[1]!.length) as "h1" | "h2" | "h3"; blocks.push(React.createElement(tag, { key: "h" + i }, inlineMarkdown(heading[2]!, "h" + i))); }
      else paragraph.push(line);
    }
  }
  flushParagraph("end-p"); flushList("end-l");
  return <div className="rn-vibe-markdown">{blocks}</div>;
}
