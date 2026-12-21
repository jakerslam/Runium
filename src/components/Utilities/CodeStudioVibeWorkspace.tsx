"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Check, ChevronDown, FileCode2, Paperclip, Square, X } from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import "./codeStudioVibeWorkspace.css";

type Message = { role: "user" | "assistant"; content: string; time: number };
type Proposal = { op: "write" | "delete" | "rename" | "package-add" | "package-remove"; path: string; to?: string; packageName?: string; before: string; content?: string };
type Thread = { messages: Message[] };
const threadKey = (id: string) => `runium:vibe:thread:v1:${id}`;

async function streamChat(model: string, messages: Message[], signal: AbortSignal, onText: (text: string) => void, onUsage: (usage: string) => void) {
  const response = await fetch("/api/vibe", {
    method: "POST", signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: messages.map(({ role, content }) => ({ role, content })) }),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}: ${(await response.text()).slice(0, 500)}`);
  if (!response.body) throw new Error("The provider did not return a streaming response.");
  const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6); if (data === "[DONE]") return;
      try { const parsed = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } }; const text = parsed.choices?.[0]?.delta?.content; if (text) onText(text); if (parsed.usage) onUsage(`${parsed.usage.prompt_tokens ?? 0} prompt · ${parsed.usage.completion_tokens ?? 0} completion tokens`); }
      catch { /* Ignore incomplete or provider metadata frames. */ }
    }
  }
}

function readProposal(text: string, project: SandboxProject): Proposal[] {
  const match = text.match(/\{\s*"changes"\s*:\s*\[[\s\S]*?\]\s*\}/g)?.at(-1);
  if (!match) return [];
  const value: unknown = JSON.parse(match);
  if (!value || typeof value !== "object" || !Array.isArray((value as { changes?: unknown }).changes)) return [];
  return (value as { changes: unknown[] }).changes.map(item => {
    if (!item || typeof item !== "object") throw new Error("Invalid file proposal.");
    const change = item as { op?: unknown; path?: unknown; to?: unknown; content?: unknown };
    const op = change.op ?? "write";
    const safePath = (path: unknown): path is string => typeof path === "string" && !!path.trim() && !path.startsWith("/") && !path.split("/").includes("..") && !path.includes("\\");
    if (op === "package-add" || op === "package-remove") {
      const packageName = (item as { packageName?: unknown }).packageName;
      if (typeof packageName !== "string" || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(packageName)) throw new Error("The proposal contained an invalid dependency name.");
      return { op, path: `package:${packageName}`, packageName, before: project.packages.includes(packageName) ? "present" : "absent" };
    }
    if (!safePath(change.path) || !["write", "delete", "rename"].includes(String(op))) throw new Error("The proposal contained an invalid operation or path.");
    if (op === "write" && typeof change.content !== "string") throw new Error("A file write needs complete file contents.");
    if (op === "rename" && (!safePath(change.to) || change.to === change.path)) throw new Error("A file rename needs a distinct safe destination path.");
    if (op !== "write" && change.content !== undefined && typeof change.content !== "string") throw new Error("The proposal contained an invalid file body.");
    return { op: op as Proposal["op"], path: change.path, to: typeof change.to === "string" ? change.to : undefined, content: typeof change.content === "string" ? change.content : undefined, before: project.files.find(file => file.name === change.path)?.content ?? "" };
  });
}

export function CodeStudioVibeWorkspace({ project, update, renderEditor, preview, activeFileId, onSelectFile, saveCheckpoint }: {
  project: SandboxProject; update: (fn: (p: SandboxProject) => SandboxProject) => void;
  renderEditor: (file: SandboxProject["files"][number], id: string, active: boolean) => React.ReactNode;
  preview: React.ReactNode; activeFileId: string; onSelectFile: (id: string) => void; saveCheckpoint: () => Promise<unknown>;
}) {
  const [thread, setThread] = useState<Thread>({ messages: [] });
  const [threadHistory, setThreadHistory] = useState<Thread[]>([]);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("gpt-4.1-mini"); const [busy, setBusy] = useState(false); const [usage, setUsage] = useState("");
  const [error, setError] = useState(""); const [retryAvailable, setRetryAvailable] = useState(false); const [contextIds, setContextIds] = useState<string[] | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]); const [surface, setSurface] = useState<"preview" | "source" | "changes">("preview");
  const [chatSize, setChatSize] = useState(340); const controller = useRef<AbortController | null>(null); const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(threadKey(project.id)) ?? "{\"messages\":[]}") as Thread | { active?: Thread; archived?: Thread[] };
      if ("active" in saved && saved.active) { setThread(saved.active); setThreadHistory(saved.archived ?? []); }
      else { setThread("messages" in saved ? saved : { messages: [] }); setThreadHistory([]); }
    } catch { setThread({ messages: [] }); setThreadHistory([]); }
    setProposals([]);
  }, [project.id]);
  useEffect(() => { localStorage.setItem(threadKey(project.id), JSON.stringify({ active: thread, archived: threadHistory })); end.current?.scrollIntoView({ block: "end" }); }, [project.id, thread, threadHistory]);
  const files = useMemo(() => project.files.filter(file => contextIds === null || contextIds.includes(file.id)), [project.files, contextIds]);
  const stop = () => controller.current?.abort();
  const send = async () => {
    const question = prompt.trim(); if (!question || busy) return;
    const user: Message = { role: "user", content: question, time: Date.now() };
    const context = files.map(file => `\n\n--- ${file.name} ---\n${file.content}`).join("");
    const outgoing = [...thread.messages, user, { role: "user" as const, content: `Selected project: ${project.name}\nFiles available for context:${context || " none selected"}`, time: Date.now() }];
    setThread(old => ({ messages: [...old.messages, user, { role: "assistant", content: "", time: Date.now() }] })); setPrompt(""); setBusy(true); setError(""); setRetryAvailable(false); setUsage(""); setProposals([]);
    const abort = new AbortController(); controller.current = abort;
    try {
      let text = "";
      await streamChat(model, outgoing, abort.signal, chunk => { text += chunk; setThread(old => ({ messages: old.messages.map((message, index) => index === old.messages.length - 1 ? { ...message, content: text } : message) })); }, setUsage);
      setProposals(readProposal(text, project)); setRetryAvailable(false);
    } catch (reason) { if (abort.signal.aborted) setThread(old => ({ messages: old.messages.at(-1)?.role === "assistant" && !old.messages.at(-1)?.content ? old.messages.slice(0, -1) : old.messages })); else { const detail = reason instanceof Error ? reason.message : "Provider request failed."; const notConfigured = detail.includes("not configured for this workspace"); setError(notConfigured ? "The OpenAI server connection is not configured. Ask the workspace owner to set OPENAI_API_KEY in the server environment." : detail); setRetryAvailable(!notConfigured); setPrompt(question); setThread(old => ({ messages: old.messages.at(-1)?.role === "assistant" ? old.messages.slice(0, -2) : old.messages })); } }
    finally { setBusy(false); controller.current = null; }
  };
  const accept = async (proposal: Proposal) => {
    if (proposal.op === "package-add" || proposal.op === "package-remove") {
      const current = project.packages.includes(proposal.packageName!) ? "present" : "absent";
      if (current !== proposal.before) { setError(`${proposal.path} changed after the proposal. Review project dependencies before applying.`); return; }
    }
    const currentFile = project.files.find(file => file.name === proposal.path);
    const current = currentFile?.content ?? "";
    if (proposal.op !== "package-add" && proposal.op !== "package-remove" && (current !== proposal.before || (proposal.op !== "write" && !currentFile))) { setError(`${proposal.path} changed after the proposal. Review the latest file before applying.`); return; }
    if (proposal.op === "rename" && project.files.some(file => file.name === proposal.to)) { setError(`${proposal.to} already exists. Review the destination before applying.`); return; }
    try { await saveCheckpoint(); } catch (reason) { setError(reason instanceof Error ? `Could not save a recovery point: ${reason.message}` : "Could not save a recovery point."); return; }
    update(currentProject => {
      if (proposal.op === "package-add") return { ...currentProject, packages: [...new Set([...currentProject.packages, proposal.packageName!])] };
      if (proposal.op === "package-remove") return { ...currentProject, packages: currentProject.packages.filter(name => name !== proposal.packageName) };
      if (proposal.op === "delete") return { ...currentProject, files: currentProject.files.filter(file => file.name !== proposal.path) };
      if (proposal.op === "rename") return { ...currentProject, files: currentProject.files.map(file => file.name === proposal.path ? { ...file, name: proposal.to! } : file) };
      if (currentProject.files.some(file => file.name === proposal.path)) return { ...currentProject, files: currentProject.files.map(file => file.name === proposal.path ? { ...file, content: proposal.content! } : file) };
      return { ...currentProject, files: [...currentProject.files, { id: crypto.randomUUID(), name: proposal.path, lang: proposal.path.endsWith(".css") ? "css" : /\.(?:js|jsx|ts|tsx)$/.test(proposal.path) ? "js" : "html", content: proposal.content! }] };
    });
    setProposals(items => items.filter(item => item !== proposal));
  };
  const active = project.files.find(file => file.id === activeFileId) ?? project.files[0];
  return <section className="rn-vibe" aria-label="Vibe Code workspace" style={{ "--vibe-chat-width": `${chatSize}px` } as React.CSSProperties}>
    <nav className="rn-vibe-mobile-surfaces" aria-label="Vibe workspace surface"><button type="button" aria-pressed={surface === "preview"} onClick={() => setSurface("preview")}>Preview</button><button type="button" aria-pressed={surface === "source"} onClick={() => setSurface("source")}>Source</button><button type="button" aria-pressed={surface === "changes"} onClick={() => setSurface("changes")}>Changes {proposals.length ? `(${proposals.length})` : ""}</button><span>{busy ? "Generating…" : "Ready"}</span></nav>
    <aside className="rn-vibe-chat" aria-label="Vibe Code conversation">
      <header className="rn-vibe-chat-head"><div><strong>Vibe Code</strong><small>{project.name} · conversation saved locally</small></div><div className="rn-vibe-conversation-actions"><select aria-label="Conversation history" value="" disabled={threadHistory.length === 0} onChange={event => { const index = Number(event.target.value); const selected = threadHistory[index]; if (!selected) return; setThreadHistory(items => items.map((item, itemIndex) => itemIndex === index ? thread : item)); setThread(selected); setProposals([]); }}><option value="">History · {threadHistory.length}</option>{threadHistory.map((item, index) => <option key={index} value={index}>{item.messages.find(message => message.role === "user")?.content.slice(0, 48) || "New conversation"}</option>)}</select><button type="button" aria-label="New conversation" title="New conversation" onClick={() => { if (thread.messages.length) setThreadHistory(items => [thread, ...items].slice(0, 20)); setThread({ messages: [] }); setProposals([]); }}>＋</button></div></header>
      <label className="rn-vibe-provider">Provider <select aria-label="AI provider"><option>OpenAI</option></select><select aria-label="Model" value={model} onChange={event => setModel(event.target.value)}><option value="gpt-4.1-mini">GPT-4.1 mini</option><option value="gpt-4.1">GPT-4.1</option><option value="o4-mini">o4-mini</option></select></label>
      <p className="rn-vibe-provider-note">Provider requests use the workspace server connection.</p>
      <div className="rn-vibe-messages" aria-live="polite">{thread.messages.length === 0 ? <div className="rn-vibe-empty"><FileCode2 size={22}/><strong>Build with your project</strong><p>Ask a question or request a change. Nothing is applied until you review it.</p></div> : thread.messages.map((message, i) => <article className={`rn-vibe-message is-${message.role}`} key={message.time + ":" + i}><strong>{message.role === "user" ? "You" : "Runium"}</strong><p>{message.content.replace(/\n?\{\s*"changes"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/, "").trim() || (busy ? "Thinking…" : "")}</p></article>)}<div ref={end}/></div>
      {error && <div className="rn-vibe-error" role="alert"><span>{error}</span>{retryAvailable && <button type="button" onClick={() => void send()}>Retry</button>}<button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={13}/></button></div>}
      <details className="rn-vibe-context"><summary><Paperclip size={13}/> Context · {contextIds === null ? "all files" : `${contextIds.length} files`} <ChevronDown size={12}/></summary><div>{project.files.map(file => <label key={file.id}><input type="checkbox" checked={contextIds === null || contextIds.includes(file.id)} onChange={event => setContextIds(ids => { const selected = ids ?? project.files.map(item => item.id); return event.target.checked ? [...new Set([...selected, file.id])] : selected.filter(id => id !== file.id); })}/>{file.name}</label>)}<small>All project files are available by default. Clear every check to select none.</small></div></details>
      <form className="rn-vibe-composer" onSubmit={event => { event.preventDefault(); void send(); }}><textarea aria-label="Message Runium" placeholder="Ask about this project…" rows={3} value={prompt} onChange={event => setPrompt(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void send(); } }}/><footer><span>{usage || "⌘/Ctrl + Enter to send"}</span>{busy ? <button type="button" aria-label="Stop generation" onClick={stop}><Square size={13}/> Stop</button> : <button type="submit" aria-label="Send message" disabled={!prompt.trim()}><ArrowUp size={16}/></button>}</footer></form>
    </aside>
    <div className="rn-vibe-chat-resize" role="separator" aria-label="Resize conversation panel" aria-orientation="vertical" aria-valuemin={280} aria-valuemax={520} aria-valuenow={chatSize} aria-valuetext={`${chatSize} pixels`} tabIndex={0} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); const move = (pointer: PointerEvent) => setChatSize(Math.max(280, Math.min(520, pointer.clientX))); const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up, { once: true }); }} onKeyDown={event => { if (event.key === "ArrowLeft") setChatSize(value => Math.max(280, value - 16)); if (event.key === "ArrowRight") setChatSize(value => Math.min(520, value + 16)); }}/>
    <main className="rn-vibe-workspace"><nav className="rn-vibe-surfaces" aria-label="Vibe workspace surface"><button type="button" aria-pressed={surface === "preview"} onClick={() => setSurface("preview")}>Preview</button><button type="button" aria-pressed={surface === "source"} onClick={() => setSurface("source")}>Source</button><button type="button" aria-pressed={surface === "changes"} onClick={() => setSurface("changes")}>Changes {proposals.length ? `(${proposals.length})` : ""}</button><span>{busy ? "Generating…" : "Ready"}</span></nav>
      {surface === "preview" && <div className="rn-vibe-preview">{preview}</div>}
      {surface === "source" && <div className="rn-vibe-source"><nav aria-label="Project files">{project.files.map(file => <button key={file.id} type="button" aria-current={active?.id === file.id ? "page" : undefined} onClick={() => onSelectFile(file.id)}>{file.name}</button>)}</nav><section>{active && renderEditor(active, "vibe-source-" + active.id, true)}</section></div>}
      {surface === "changes" && <section className="rn-vibe-changes"><header><strong>Proposed changes</strong><button type="button" onClick={() => setProposals([])} disabled={!proposals.length}>Reject all</button></header>{proposals.length ? proposals.map(proposal => <article key={proposal.path}><header><strong>{proposal.path}{proposal.op === "rename" ? ` → ${proposal.to}` : ""} · {proposal.op}</strong><button type="button" onClick={() => setProposals(items => items.filter(item => item !== proposal))}>Reject</button><button type="button" onClick={() => void accept(proposal)}><Check size={13}/> Accept change</button></header><pre><del>{proposal.before || (proposal.op === "write" ? "(new file)" : "")}</del><ins>{proposal.op === "delete" ? "(file will be deleted)" : proposal.op === "rename" ? `(moved to ${proposal.to})` : proposal.op === "package-add" ? `Add ${proposal.packageName}` : proposal.op === "package-remove" ? `Remove ${proposal.packageName}` : proposal.content}</ins></pre></article>) : <p>No proposed changes. Ask for a code change and review it here.</p>}</section>}
    </main>
  </section>;
}
