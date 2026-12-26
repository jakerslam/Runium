import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cssLanguage } from "@codemirror/lang-css";
import { htmlLanguage } from "@codemirror/lang-html";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { pythonLanguage } from "@codemirror/lang-python";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import type { ConversationMetadata, MessageIdentity } from "../../runtime/vibeCollaboration";
import type { SandboxProject } from "./codePlaygroundHelpers";

export type VibeMessage = { role: "user" | "assistant" | "system" | "service"; content: string; time: number; identity?: MessageIdentity };
export type VibeThread = { id: string; title: string; updatedAt: number; messages: VibeMessage[]; collaboration?: ConversationMetadata };
export function VibeMessageAuthor({ message }: { message: VibeMessage }) {
  const name = message.identity?.origin === "local" ? message.identity.author.displayName :
    message.role === "user" ? "You" : message.role === "assistant" ? "Runium" : "Imported " + message.role;
  return <strong>{name}</strong>;
}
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
  if (/\b(?:AIza[\w-]{30,}|sk-[\w-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[A-Z0-9]{16})\b/.test(file.content)) return false;
  return true;
}

function isSafeVibeProposalPath(path: unknown): path is string {
  if (typeof path !== "string" || !path || path !== path.trim() || path.startsWith("/") || path.includes("\\") || isProtectedVibePath(path)) return false;
  const parts = path.split("/");
  return parts.every(part => !!part && part !== "." && part !== "..");
}

export function normalizeThread(value: unknown): VibeThread | null {
  if (!value || typeof value !== "object") return null;
  const thread = value as Partial<VibeThread> & { messages?: unknown };
  if (!Array.isArray(thread.messages)) return null;
  const messages = thread.messages.filter((item): item is VibeMessage => !!item && typeof item === "object" &&
    (["user", "assistant", "system", "service"].includes((item as VibeMessage).role)) &&
    typeof (item as VibeMessage).content === "string" && typeof (item as VibeMessage).time === "number");
  return {
    id: typeof thread.id === "string" ? thread.id : crypto.randomUUID(),
    title: typeof thread.title === "string" && thread.title.trim() ? thread.title : "New conversation",
    updatedAt: typeof thread.updatedAt === "number" ? thread.updatedAt : Date.now(),
    messages,
    ...(thread.collaboration ? { collaboration: thread.collaboration } : {}),
  };
}

export function readVibeProposals(text: string, project: SandboxProject, readablePaths?: ReadonlySet<string>): VibeProposal[] {
  const starts = [...text.matchAll(/\{\s*"changes"\s*:/g)];
  if (!starts.length) return [];
  let parsed: unknown;
  for (const start of starts.reverse()) {
    const offset = start.index!;
    let depth = 0, quoted = false, escaped = false;
    for (let i = offset; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') quoted = false;
      } else if (char === '"') quoted = true;
      else if (char === "{") depth++;
      else if (char === "}" && --depth === 0) {
        try { parsed = JSON.parse(text.slice(offset, i + 1)); } catch { /* Try an earlier object. */ }
        break;
      }
    }
    if (parsed) break;
  }
  if (!parsed) throw new Error("The file proposal was incomplete. Ask the assistant to retry the edit.");
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { changes?: unknown }).changes)) return [];
  return (parsed as { changes: unknown[] }).changes.map(item => {
    if (!item || typeof item !== "object") throw new Error("The response included an invalid file proposal.");
    const change = item as { op?: unknown; path?: unknown; to?: unknown; content?: unknown; packageName?: unknown };
    const op = typeof change.op === "string" ? change.op : "write";
    if (op === "package-add" || op === "package-remove") {
      if (typeof change.packageName !== "string" || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(change.packageName)) throw new Error("The proposal contained an invalid dependency name.");
      return { op, path: "package:" + change.packageName, packageName: change.packageName, before: project.packages.includes(change.packageName) ? "present" : "absent", beforeExists: project.packages.includes(change.packageName) };
    }
    if (!isSafeVibeProposalPath(change.path) || !["write", "delete", "rename"].includes(op)) throw new Error("The proposal contained an invalid operation or protected path.");
    if (op === "write" && typeof change.content !== "string") throw new Error("A file write needs complete file contents.");
    if (op === "rename" && (!isSafeVibeProposalPath(change.to) || change.to === change.path)) throw new Error("A file rename needs a distinct safe destination path.");
    if (change.content !== undefined && typeof change.content !== "string") throw new Error("The proposal contained an invalid file body.");
    if (typeof change.content === "string" && /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:api[_-]?key|secret[_-]?key|access[_-]?token)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/i.test(change.content)) throw new Error("The proposal included credential-like content and was blocked.");
    const current = project.files.find(file => file.name === change.path);
    if (current && readablePaths && !readablePaths.has(current.name)) throw new Error("Attach " + current.name + " before changing it.");
    if (current && !safeContextFile(current)) throw new Error("The proposal refers to a protected file.");
    if (op !== "write" && !current) throw new Error("A delete or rename proposal must refer to an existing file.");
    return { op: op as VibeProposal["op"], path: change.path, to: typeof change.to === "string" ? change.to : undefined, content: typeof change.content === "string" ? change.content : undefined, before: current?.content ?? "", beforeExists: !!current };
  });
}

export function applyVibeProposalBatch(project: SandboxProject, proposals: VibeProposal[]): { project: SandboxProject; error?: undefined } | { project: null; error: string } {
  let next: SandboxProject = { ...project, files: project.files.map(file => ({ ...file })), packages: [...project.packages], folders: [...(project.folders ?? [])] };
  const addFolders = (path: string) => {
    const parts = path.split("/").slice(0, -1);
    next = { ...next, folders: [...new Set([...(next.folders ?? []), ...parts.map((_, index) => parts.slice(0, index + 1).join("/"))])] };
  };
  for (const proposal of proposals) {
    if (proposal.op === "package-add" || proposal.op === "package-remove") {
      const packageName = proposal.packageName ?? "";
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(packageName)) return { project: null, error: "The proposal contained an invalid dependency name." };
      const exists = next.packages.includes(packageName);
      if (exists !== proposal.beforeExists) return { project: null, error: proposal.path + " changed after the proposal. Review project dependencies before applying." };
      next = proposal.op === "package-add" ? { ...next, packages: [...new Set([...next.packages, packageName])] } : { ...next, packages: next.packages.filter(name => name !== packageName) };
      continue;
    }
    if (!isSafeVibeProposalPath(proposal.path) || proposal.op === "rename" && (!isSafeVibeProposalPath(proposal.to) || proposal.to === proposal.path)) return { project: null, error: "The proposal contained an invalid or protected path." };
    const current = next.files.find(file => file.name === proposal.path);
    if (!!current !== proposal.beforeExists || (current && current.content !== proposal.before)) return { project: null, error: proposal.path + " changed after the proposal. Review the latest file before applying." };
    if (proposal.op === "rename" && next.files.some(file => file.name === proposal.to)) return { project: null, error: proposal.to + " already exists. Review the destination before applying." };
    if (proposal.op === "delete") next = { ...next, files: next.files.filter(file => file.name !== proposal.path) };
    else if (proposal.op === "rename") {
      addFolders(proposal.to!);
      next = { ...next, files: next.files.map(file => file.name === proposal.path ? { ...file, name: proposal.to! } : file) };
    } else if (proposal.op === "write") {
      if (typeof proposal.content !== "string") return { project: null, error: "A file write needs complete file contents." };
      if (current) next = { ...next, files: next.files.map(file => file.name === proposal.path ? { ...file, content: proposal.content! } : file) };
      else {
        addFolders(proposal.path);
        const extension = proposal.path.split(".").at(-1)?.toLowerCase();
        next = { ...next, files: [...next.files, { id: crypto.randomUUID(), name: proposal.path, lang: extension === "css" ? "css" : ["js", "jsx", "ts", "tsx", "py"].includes(extension ?? "") ? "js" : "html", content: proposal.content }] };
      }
    }
  }
  return { project: next };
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

function VibeCodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setCopyFailed(false); window.setTimeout(() => setCopied(false), 1400); }
    catch { setCopied(false); setCopyFailed(true); }
  };
  return <div className="rn-vibe-code-block">
    <header><small>{language || "Code"}</small><button type="button" aria-label={copied ? "Code copied" : "Copy code"} title={copyFailed ? "Clipboard access was unavailable" : "Copy code"} onClick={() => void copy()}>{copied ? <Check size={12}/> : <Copy size={12}/>}<span>{copied ? "Copied" : "Copy"}</span></button></header>
    <pre className="rn-vibe-code">{highlighted(code, language)}</pre>
  </div>;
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
      blocks.push(<VibeCodeBlock code={code.join("\n")} language={language} key={"code" + i}/>);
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
