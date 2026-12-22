"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, Check, ChevronDown, CircleAlert, Clock3, FileCode2, Folder, History, MoreHorizontal,
  PanelLeftClose, PanelLeftOpen, Paperclip, Plus, Search, Square, X,
} from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import {
  isProtectedVibePath, normalizeThread, proposalDiffRows, proposalLineDelta, readVibeProposals, safeContextFile,
  type VibeMessage, type VibeProposal, type VibeThread, VibeMarkdown,
} from "./codeStudioVibePresentation";
import "./codeStudioVibeWorkspace.css";

type Activity = { id: string; label: string; state: "pending" | "running" | "done" | "failed" | "cancelled" | "review"; detail: string; time: number };
type DiagnosticContext = { kind: string; location: string; message: string };
const threadKey = (id: string) => "runium:vibe:thread:v2:" + id;
const draftKey = (id: string) => "runium:vibe:draft:v1:" + id;
const layoutKey = (id: string) => "runium:vibe:layout:v1:" + id;
const shortTitle = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 58) || "New conversation";
const threadPreview = (thread: VibeThread) => shortTitle(thread.messages.find(message => message.role === "user")?.content ?? thread.title);
const timeLabel = (time: number) => {
  const elapsed = Math.max(0, Date.now() - time);
  if (elapsed < 60_000) return "just now";
  if (elapsed < 3_600_000) return Math.floor(elapsed / 60_000) + "m ago";
  if (elapsed < 86_400_000) return Math.floor(elapsed / 3_600_000) + "h ago";
  return new Date(time).toLocaleDateString();
};
const displayResponse = (text: string) => text.replace(/\n?\{\s*"changes"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/, "").trim();
const safePath = (path: string) => !isProtectedVibePath(path);

async function streamChat(model: string, messages: VibeMessage[], signal: AbortSignal, onText: (text: string) => void, onUsage: (usage: string) => void) {
  const response = await fetch("/api/vibe", {
    method: "POST", signal, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: messages.map(message => ({ role: message.role, content: message.content })) }),
  });
  if (!response.ok) {
    let detail = "Provider returned " + response.status + ".";
    try { const body = await response.json() as { error?: string }; if (body.error) detail = body.error; } catch { /* Keep the bounded status message. */ }
    throw new Error(detail);
  }
  if (!response.body) throw new Error("The provider did not return a streaming response.");
  const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n"); buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") return;
      try {
        const parsed = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
        const text = parsed.choices?.[0]?.delta?.content;
        if (text) onText(text);
        if (parsed.usage) onUsage((parsed.usage.prompt_tokens ?? 0) + " prompt · " + (parsed.usage.completion_tokens ?? 0) + " completion tokens");
      } catch { /* Ignore provider metadata frames. */ }
    }
  }
}

export function CodeStudioVibeWorkspace({ project, update, renderEditor, preview, activeFileId, onSelectFile, saveCheckpoint, diagnostics = [], previewStopped = false, previewError = "", onStatusChange }: {
  project: SandboxProject;
  update: (fn: (p: SandboxProject) => SandboxProject) => void;
  renderEditor: (file: SandboxProject["files"][number], id: string, active: boolean) => React.ReactNode;
  preview: React.ReactNode;
  activeFileId: string;
  onSelectFile: (id: string) => void;
  saveCheckpoint: () => Promise<unknown>;
  diagnostics?: DiagnosticContext[];
  previewStopped?: boolean;
  previewError?: string;
  onStatusChange?: (status: string) => void;
}) {
  const active = project.files.find(file => file.id === activeFileId) ?? project.files[0];
  const [thread, setThread] = useState<VibeThread>(() => normalizeThread({ messages: [] })!);
  const [threadHistory, setThreadHistory] = useState<VibeThread[]>([]);
  const [prompt, setPrompt] = useState("");
  const [loadedProjectId, setLoadedProjectId] = useState<string | null>(null);
  const [model, setModel] = useState("gpt-4.1-mini");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [usage, setUsage] = useState("");
  const [error, setError] = useState("");
  const [retryAvailable, setRetryAvailable] = useState(false);
  const [contextIds, setContextIds] = useState<string[]>([]);
  const [contextSearch, setContextSearch] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [selectionContext, setSelectionContext] = useState("");
  const [selectionFile, setSelectionFile] = useState("");
  const [includeDiagnostics, setIncludeDiagnostics] = useState(false);
  const [proposals, setProposals] = useState<VibeProposal[]>([]);
  const [surface, setSurface] = useState<"preview" | "source" | "changes">("preview");
  const [mobileView, setMobileView] = useState<"chat" | "workspace">("chat");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [chatSize, setChatSize] = useState(() => {
    try { const value = JSON.parse(localStorage.getItem(layoutKey(project.id)) ?? "{}") as { width?: number }; if (typeof value.width === "number") return Math.max(280, Math.min(620, value.width)); } catch { /* Use a responsive default. */ }
    return Math.round((typeof window === "undefined" ? 1200 : window.innerWidth) * 0.3);
  });
  const [collapsed, setCollapsed] = useState(() => {
    try { return Boolean((JSON.parse(localStorage.getItem(layoutKey(project.id)) ?? "{}") as { collapsed?: boolean }).collapsed); } catch { return false; }
  });
  const [activity, setActivity] = useState<Activity[]>([]);
  const controller = useRef<AbortController | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  const messagesPane = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const resizeStart = useRef<{ rootLeft: number } | null>(null);
  const previousMessageCount = useRef(0);
  const retryQuestion = useRef("");
  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(threadKey(project.id)) ?? "null") as { active?: unknown; archived?: unknown } | unknown;
      const previous = JSON.parse(localStorage.getItem("runium:vibe:thread:v1:" + project.id) ?? "null") as unknown;
      const source = saved ?? previous;
      if (source && typeof source === "object" && "active" in source) {
        const record = source as { active?: unknown; archived?: unknown };
        setThread(normalizeThread(record.active) ?? normalizeThread({ messages: [] })!);
        setThreadHistory(Array.isArray(record.archived) ? record.archived.map(normalizeThread).filter((item): item is VibeThread => !!item).slice(0, 30) : []);
      } else {
        setThread(normalizeThread(source) ?? normalizeThread({ messages: [] })!);
        setThreadHistory([]);
      }
      setPrompt(localStorage.getItem(draftKey(project.id)) ?? "");
      const layout = JSON.parse(localStorage.getItem(layoutKey(project.id)) ?? "{}") as { width?: number; collapsed?: boolean };
      if (typeof layout.width === "number") setChatSize(Math.max(280, Math.min(620, layout.width)));
      setCollapsed(Boolean(layout.collapsed));
    } catch { setThread(normalizeThread({ messages: [] })!); setThreadHistory([]); setPrompt(""); }
    setProposals([]); setActivity([]); setSelectionContext(""); setSelectionFile(""); setIncludeDiagnostics(false);
    setContextIds(active && safeContextFile(active) ? [active.id] : []);
    setLoadedProjectId(project.id);
  }, [project.id]);

  useEffect(() => {
    if (loadedProjectId !== project.id) return;
    try { localStorage.setItem(threadKey(project.id), JSON.stringify({ active: thread, archived: threadHistory })); } catch { /* Storage may be unavailable. */ }
  }, [loadedProjectId, project.id, thread, threadHistory]);
  useEffect(() => {
    if (loadedProjectId === project.id) {
      try { localStorage.setItem(draftKey(project.id), prompt); } catch { /* Storage may be unavailable. */ }
    }
    if (textarea.current) { textarea.current.style.height = "auto"; textarea.current.style.height = Math.min(180, textarea.current.scrollHeight) + "px"; }
  }, [loadedProjectId, project.id, prompt]);
  useEffect(() => {
    if (loadedProjectId !== project.id) return;
    try { localStorage.setItem(layoutKey(project.id), JSON.stringify({ width: chatSize, collapsed })); } catch { /* Storage may be unavailable. */ }
  }, [loadedProjectId, project.id, chatSize, collapsed]);
  useEffect(() => {
    const pane = messagesPane.current;
    const nearBottom = pane ? pane.scrollHeight - pane.scrollTop - pane.clientHeight < 100 : true;
    const newTurn = thread.messages.length > previousMessageCount.current;
    if (nearBottom && (newTurn || busy)) pane?.scrollTo({ top: pane.scrollHeight, behavior: newTurn ? "smooth" : "auto" });
    previousMessageCount.current = thread.messages.length;
  }, [thread.messages, busy]);
  useEffect(() => {
    const abort = new AbortController();
    void fetch("/api/vibe", { method: "GET", signal: abort.signal, headers: { Accept: "application/json" } })
      .then(async response => {
        if (!response.ok) throw new Error("Provider status is unavailable.");
        const result = await response.json() as { configured?: unknown };
        setConfigured(result.configured === true);
      })
      .catch(reason => { if (!abort.signal.aborted) { setConfigured(false); setError(reason instanceof Error ? reason.message : "Provider status is unavailable."); } });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const changed = proposals.reduce((total, proposal) => {
      const delta = proposalLineDelta(proposal);
      return { added: total.added + delta.added, removed: total.removed + delta.removed };
    }, { added: 0, removed: 0 });
    const previewStatus = previewError ? "Preview · Error" : previewStopped ? "Preview · Stopped" : "Preview · Running";
    onStatusChange?.(surface === "preview" ? previewStatus + " · " + project.name : surface === "source" ? "Source · " + (active?.lang.toUpperCase() ?? "no file") + " · " + project.name : "Changes · " + proposals.length + " pending · +" + changed.added + " / −" + changed.removed + " lines · " + project.name);
  }, [surface, proposals, active?.lang, project.name, previewStopped, previewError, onStatusChange]);

  useEffect(() => {
    if (!historyOpen && !moreOpen && !contextOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setHistoryOpen(false); setMoreOpen(false); setContextOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (historyOpen && !target?.closest(".rn-vibe-chat-head")) setHistoryOpen(false);
      if (moreOpen && !target?.closest(".rn-vibe-chat-head")) setMoreOpen(false);
      if (contextOpen && !target?.closest(".rn-vibe-context-picker") && !target?.closest(".rn-vibe-composer-tools")) setContextOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [historyOpen, moreOpen, contextOpen]);

  const safeFiles = useMemo(() => project.files.filter(safeContextFile), [project.files]);
  const selectedFiles = safeFiles.filter(file => contextIds.includes(file.id));
  const selectedCharacters = selectedFiles.reduce((sum, file) => sum + file.content.length, 0) + selectionContext.length + (includeDiagnostics ? diagnostics.reduce((sum, item) => sum + item.message.length + item.location.length, 0) : 0);
  const approxTokens = Math.ceil(selectedCharacters / 4);
  const historyCharacters = thread.messages.reduce((sum, message) => sum + message.content.length, 0);
  const requestTooLarge = selectedCharacters + historyCharacters + prompt.length > 235_000 || thread.messages.length >= 32;
  const excludedCount = project.files.length - safeFiles.length;
  const status = configured === null ? "Checking provider…" : configured ? "OpenAI connected" : "OpenAI not configured";

  const addActivity = useCallback((label: string, state: Activity["state"], detail: string) => {
    const entry = { id: crypto.randomUUID(), label, state, detail, time: Date.now() };
    setActivity(items => [...items.slice(-19), entry]);
    return entry.id;
  }, []);
  const updateActivity = (id: string, state: Activity["state"], detail?: string) => setActivity(items => items.map(item => item.id === id ? { ...item, state, detail: detail ?? item.detail } : item));
  const setSurfaceView = (next: "preview" | "source" | "changes") => { setSurface(next); setMobileView("workspace"); };
  const stop = () => controller.current?.abort();

  const toggleFile = (id: string) => setContextIds(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  const toggleFolder = (folder: string) => {
    const ids = safeFiles.filter(file => file.name.startsWith(folder.replace(/\/$/, "") + "/")).map(file => file.id);
    const everySelected = ids.every(id => contextIds.includes(id));
    setContextIds(current => everySelected ? current.filter(id => !ids.includes(id)) : [...new Set([...current, ...ids])]);
  };
  const changeConversation = (next: VibeThread) => {
    setThreadHistory(items => [...items.filter(item => item.id !== next.id), thread].filter(item => item.id !== thread.id).slice(-29));
    setThread(next);
    setProposals([]);
    setActivity([]);
    setHistoryOpen(false);
  };
  const newConversation = () => {
    if (busy) return;
    setThreadHistory(items => thread.messages.length ? [...items.filter(item => item.id !== thread.id), thread].slice(-30) : items);
    setThread(normalizeThread({ messages: [] })!);
    setProposals([]); setActivity([]); setError(""); setHistoryOpen(false); setMoreOpen(false);
  };

  const send = async (retry = false) => {
    const question = retry ? retryQuestion.current || prompt.trim() : prompt.trim();
    if (!question || busy || !configured || requestTooLarge) return;
    const user: VibeMessage = { role: "user", content: question, time: Date.now() };
    const contextParts = selectedFiles.map(file => "File " + file.name + ":\n" + file.content);
    if (selectionContext) contextParts.push("Current editor selection from " + (selectionFile || active?.name || "active file") + ":\n" + selectionContext);
    if (includeDiagnostics && diagnostics.length) contextParts.push("Current diagnostics:\n" + diagnostics.map(item => item.kind + " " + item.location + ": " + item.message).join("\n"));
    const context = contextParts.length ? "\n\nSelected project context (only the items shown in the composer):\n" + contextParts.join("\n\n") : "\n\nNo project files were attached.";
    const providerUser: VibeMessage = { role: "user", content: question + context, time: user.time };
    const requestMessages = [...thread.messages, providerUser];
    retryQuestion.current = question;
    setThread(previous => {
      const nextMessages: VibeMessage[] = [...previous.messages, user, { role: "assistant", content: "", time: Date.now() }];
      return { ...previous, title: previous.messages.length ? previous.title : shortTitle(question), updatedAt: Date.now(), messages: nextMessages };
    });
    if (!retry) setPrompt("");
    setBusy(true); setError(""); setRetryAvailable(false); setUsage(""); setProposals([]);
    const activityIds = [
      addActivity("Request submitted", "done", "Sent " + question.length + " prompt characters."),
      addActivity("Project context attached", "done", selectedFiles.length + " file(s), " + (includeDiagnostics ? diagnostics.length + " diagnostic(s)" : "no diagnostics") + ", about " + approxTokens + " tokens."),
      addActivity("OpenAI response", "running", model + " is generating a streaming response."),
    ];
    const abort = new AbortController(); controller.current = abort;
    try {
      let text = "";
      await streamChat(model, requestMessages, abort.signal, chunk => {
        text += chunk;
        setThread(previous => ({ ...previous, updatedAt: Date.now(), messages: previous.messages.map((message, index) => index === previous.messages.length - 1 ? { ...message, content: text } : message) }));
      }, setUsage);
      const changes = readVibeProposals(text, project);
      setProposals(changes);
      updateActivity(activityIds[2]!, "done", "Provider response completed; " + changes.length + " proposed change(s).");
      if (changes.length) addActivity("Changes awaiting review", "review", changes.map(change => change.path).join(", "));
      retryQuestion.current = "";
      setRetryAvailable(false);
    } catch (reason) {
      if (abort.signal.aborted) {
        updateActivity(activityIds[2]!, "cancelled", "Generation stopped by the user.");
        setThread(previous => previous.messages.at(-1)?.role === "assistant" && !previous.messages.at(-1)?.content ? { ...previous, messages: previous.messages.slice(0, -1) } : previous);
        setRetryAvailable(false);
      } else {
        const detail = reason instanceof Error ? reason.message : "Provider request failed.";
        const notConfigured = detail.toLowerCase().includes("not configured");
        setError(notConfigured ? "OpenAI is not configured for this workspace. Add OPENAI_API_KEY to the server environment to enable requests." : detail);
        updateActivity(activityIds[2]!, "failed", detail);
        setRetryAvailable(!notConfigured);
        setPrompt(previous => previous || question);
        setThread(previous => previous.messages.at(-1)?.role === "assistant" ? { ...previous, messages: previous.messages.slice(0, -2) } : previous);
      }
    } finally { setBusy(false); controller.current = null; }
  };

  const accept = async (proposal: VibeProposal) => {
    if (proposal.op === "package-add" || proposal.op === "package-remove") {
      const currentExists = project.packages.includes(proposal.packageName!);
      if (currentExists !== proposal.beforeExists) { setError(proposal.path + " changed after the proposal. Review project dependencies before applying."); return false; }
    } else {
      const currentFile = project.files.find(file => file.name === proposal.path);
      if (!!currentFile !== proposal.beforeExists || (currentFile && currentFile.content !== proposal.before)) { setError(proposal.path + " changed after the proposal. Review the latest file before applying."); return false; }
      if (proposal.op === "rename" && project.files.some(file => file.name === proposal.to)) { setError(proposal.to + " already exists. Review the destination before applying."); return false; }
    }
    try { await saveCheckpoint(); } catch (reason) { setError(reason instanceof Error ? "Could not save a recovery point: " + reason.message : "Could not save a recovery point."); return false; }
    const latestProject = projectRef.current;
    if (proposal.op === "package-add" || proposal.op === "package-remove") {
      if (latestProject.packages.includes(proposal.packageName!) !== proposal.beforeExists) { setError(proposal.path + " changed after the proposal. Review project dependencies before applying."); return false; }
    } else {
      const latestFile = latestProject.files.find(file => file.name === proposal.path);
      if (!!latestFile !== proposal.beforeExists || (latestFile && latestFile.content !== proposal.before)) { setError(proposal.path + " changed after the proposal. Review the latest file before applying."); return false; }
      if (proposal.op === "rename" && latestProject.files.some(file => file.name === proposal.to)) { setError(proposal.to + " already exists. Review the destination before applying."); return false; }
    }
    update(currentProject => {
      if (proposal.op === "package-add" || proposal.op === "package-remove") {
        if (currentProject.packages.includes(proposal.packageName!) !== proposal.beforeExists) { setError(proposal.path + " changed after the proposal. Review project dependencies before applying."); return currentProject; }
      } else {
        const currentFile = currentProject.files.find(file => file.name === proposal.path);
        if (!!currentFile !== proposal.beforeExists || (currentFile && currentFile.content !== proposal.before)) { setError(proposal.path + " changed after the proposal. Review the latest file before applying."); return currentProject; }
        if (proposal.op === "rename" && currentProject.files.some(file => file.name === proposal.to)) { setError(proposal.to + " already exists. Review the destination before applying."); return currentProject; }
      }
      if (proposal.op === "package-add") return { ...currentProject, packages: [...new Set([...currentProject.packages, proposal.packageName!])] };
      if (proposal.op === "package-remove") return { ...currentProject, packages: currentProject.packages.filter(name => name !== proposal.packageName) };
      if (proposal.op === "delete") return { ...currentProject, files: currentProject.files.filter(file => file.name !== proposal.path) };
      if (proposal.op === "rename") {
        const pathParts = proposal.to!.split("/").slice(0, -1);
        const folders = [...new Set([...(currentProject.folders ?? []), ...pathParts.map((_, index) => pathParts.slice(0, index + 1).join("/"))])];
        return { ...currentProject, folders, files: currentProject.files.map(file => file.name === proposal.path ? { ...file, name: proposal.to! } : file) };
      }
      if (currentProject.files.some(file => file.name === proposal.path)) return { ...currentProject, files: currentProject.files.map(file => file.name === proposal.path ? { ...file, content: proposal.content! } : file) };
      const extension = proposal.path.split(".").at(-1)?.toLowerCase();
      const pathParts = proposal.path.split("/").slice(0, -1);
      const folders = [...new Set([...(currentProject.folders ?? []), ...pathParts.map((_, index) => pathParts.slice(0, index + 1).join("/"))])];
      return { ...currentProject, folders, files: [...currentProject.files, { id: crypto.randomUUID(), name: proposal.path, lang: extension === "css" ? "css" : ["js", "jsx", "ts", "tsx", "py"].includes(extension ?? "") ? "js" : "html", content: proposal.content! }] };
    });
    setProposals(items => items.filter(item => item !== proposal));
    addActivity("Applied " + proposal.path, "done", "Saved a recovery checkpoint and applied the reviewed change.");
    return true;
  };
  const acceptAll = async () => { for (const proposal of [...proposals]) { if (!await accept(proposal)) break; } };
  const reject = (proposal: VibeProposal) => {
    setProposals(items => items.filter(item => item !== proposal));
    addActivity("Rejected " + proposal.path, "done", "The proposed change was discarded.");
  };
  const rejectAll = () => {
    if (proposals.length) addActivity("Rejected all proposals", "done", "Discarded " + proposals.length + " proposed change(s).");
    setProposals([]);
  };

  const captureSelection = () => {
    const selected = window.getSelection()?.toString().trim();
    if (selected && selected.length <= 20_000) { setSelectionContext(selected); setSelectionFile(active?.name ?? "active file"); }
    else setError("Select up to 20,000 characters in the Source editor first.");
  };
  const openAffectedFile = (proposal: VibeProposal) => {
    const file = project.files.find(item => item.name === proposal.path);
    if (file) { onSelectFile(file.id); setSurfaceView("source"); }
    else setSurfaceView("changes");
  };
  const matchingHistory = threadHistory.filter(item => (item.title + " " + threadPreview(item)).toLowerCase().includes(historySearch.trim().toLowerCase()));
  const contextSummary = selectedFiles.map(file => file.name);

  return <section className="rn-vibe" data-collapsed={collapsed} data-mobile-view={mobileView} style={{ "--vibe-chat-width": chatSize + "px" } as React.CSSProperties} aria-label="Vibe Code workspace">
    <nav className="rn-vibe-mobile-nav" aria-label="Vibe workspace surface">
      <button type="button" aria-pressed={mobileView === "chat"} onClick={() => { setCollapsed(false); setMobileView("chat"); }}>Chat</button>
      <button type="button" aria-pressed={mobileView === "workspace" && surface === "preview"} onClick={() => setSurfaceView("preview")}>Preview</button>
      <button type="button" aria-pressed={mobileView === "workspace" && surface === "source"} onClick={() => setSurfaceView("source")}>Source</button>
      <button type="button" aria-label={proposals.length ? "Changes (" + proposals.length + ")" : "Changes"} aria-pressed={mobileView === "workspace" && surface === "changes"} onClick={() => setSurfaceView("changes")}>Changes{proposals.length ? " " + proposals.length : ""}</button>
      <span>{busy ? "Generating" : status}</span>
    </nav>

    <aside className="rn-vibe-chat" aria-label="Vibe Code conversation">
      {collapsed ? <div className="rn-vibe-collapsed"><button type="button" aria-label="Restore conversation panel" title="Restore conversation panel" onClick={() => setCollapsed(false)}><PanelLeftOpen size={16}/></button></div> : <>
        <header className="rn-vibe-chat-head">
          <div className="rn-vibe-thread-title"><strong title={thread.title}>{thread.title}</strong><small>{thread.messages.length ? thread.messages.length + " messages" : "New conversation"}</small></div>
          <div className="rn-vibe-conversation-actions">
            <button type="button" aria-label="Conversation history" title="Conversation history" aria-expanded={historyOpen} onClick={() => { setHistoryOpen(value => !value); setMoreOpen(false); }}><History size={15}/></button>
            <button type="button" aria-label="New conversation" title="New conversation" disabled={busy} onClick={newConversation}><Plus size={16}/></button>
            <button type="button" aria-label="Conversation actions" title="Conversation actions" aria-expanded={moreOpen} onClick={() => { setMoreOpen(value => !value); setHistoryOpen(false); }}><MoreHorizontal size={16}/></button>
            <button type="button" className="rn-vibe-collapse" aria-label="Collapse conversation panel" title="Collapse conversation panel" onClick={() => setCollapsed(true)}><PanelLeftClose size={15}/></button>
          </div>
          {historyOpen && <section className="rn-vibe-history" aria-label="Conversation history menu">
            <label><Search size={14}/><input autoFocus type="search" placeholder="Search conversations" value={historySearch} onChange={event => setHistorySearch(event.target.value)} aria-label="Search conversations"/></label>
            <div className="rn-vibe-history-list">
              {matchingHistory.length ? matchingHistory.map(item => <article key={item.id}>
                <button type="button" className="rn-vibe-history-open" onClick={() => changeConversation(item)}><strong>{item.title}</strong><span>{threadPreview(item)}</span><small>{timeLabel(item.updatedAt)}</small></button>
                <button type="button" aria-label={"Rename " + item.title} title="Rename conversation" onClick={() => { const title = window.prompt("Conversation name", item.title)?.trim(); if (title) setThreadHistory(items => items.map(old => old.id === item.id ? { ...old, title, updatedAt: Date.now() } : old)); }}><MoreHorizontal size={14}/></button>
                <button type="button" aria-label={"Delete " + item.title} title="Delete conversation" onClick={() => setThreadHistory(items => items.filter(old => old.id !== item.id))}><X size={14}/></button>
              </article>) : <p>No saved conversations match.</p>}
            </div>
          </section>}
          {moreOpen && <div className="rn-vibe-more-menu"><button type="button" onClick={() => { const title = window.prompt("Conversation name", thread.title)?.trim(); if (title) setThread(value => ({ ...value, title, updatedAt: Date.now() })); setMoreOpen(false); }}>Rename conversation</button><button type="button" disabled={!thread.messages.length} onClick={newConversation}>Start a new conversation</button></div>}
        </header>

        <div className="rn-vibe-messages" ref={messagesPane} aria-live="polite">
          {thread.messages.length === 0 ? <div className="rn-vibe-empty">
            <div className="rn-vibe-empty-heading"><FileCode2 size={17}/><strong>What would you like to work on?</strong></div>
            <p>Review the attached context before sending. Proposed edits stay in Changes until you accept them.</p>
            <div className="rn-vibe-suggestions">
              <button type="button" onClick={() => setPrompt("Improve the visual hierarchy and responsive layout of this project. Describe the changes you recommend before editing.")}>Improve this design <span>Refine the current UI</span></button>
              <button type="button" onClick={() => setPrompt("Explain how this project is structured and where its main behavior lives.")}>Explain this project <span>Map the active files</span></button>
              <button type="button" onClick={() => setPrompt("Add a useful feature to this project. First inspect the attached context and propose a small, complete implementation.")}>Add a feature <span>Build on the current code</span></button>
              {diagnostics.length > 0 && <button type="button" onClick={() => { setIncludeDiagnostics(true); setPrompt("Fix the current diagnostics in this project. Explain each proposed edit and keep the preview working."); }}>Fix current diagnostics <span>{diagnostics.length} active issue(s)</span></button>}
            </div>
          </div> : thread.messages.map((message, index) => {
            const shown = displayResponse(message.content);
            return <article className={"rn-vibe-message is-" + message.role} key={message.time + ":" + index}>
              <div className="rn-vibe-message-meta"><strong>{message.role === "user" ? "You" : "Runium"}</strong><time>{timeLabel(message.time)}</time></div>
              {shown ? <VibeMarkdown content={shown}/> : busy && message.role === "assistant" ? <div className="rn-vibe-thinking"><span/><span/><span/> Generating response</div> : null}
            </article>;
          })}
        </div>
        {activity.length > 0 && <details className="rn-vibe-activity"><summary><Clock3 size={13}/><span>Activity</span><small>{activity.length} events</small><ChevronDown size={13}/></summary><ol>{activity.map(item => <li key={item.id} className={"is-" + item.state}><i aria-hidden="true">{item.state === "done" ? "✓" : item.state === "failed" ? "!" : item.state === "cancelled" ? "–" : item.state === "running" ? "…" : item.state === "review" ? "↗" : "·"}</i><div><strong>{item.label}</strong><small>{item.detail}</small></div><time>{new Date(item.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></li>)}</ol></details>}
        {proposals.length > 0 && <button type="button" className="rn-vibe-change-summary" onClick={() => setSurfaceView("changes")}><span>{proposals.length} proposed change{proposals.length === 1 ? "" : "s"}</span><small>Review before applying</small><ChevronDown size={14}/></button>}
        {error && <div className="rn-vibe-error" role="alert"><CircleAlert size={15}/><span>{error}</span>{retryAvailable && <button type="button" onClick={() => void send(true)}>Retry</button>}<button type="button" aria-label="Dismiss error" onClick={() => { setError(""); setRetryAvailable(false); }}><X size={14}/></button></div>}

        <section className="rn-vibe-composer" aria-label="Message composer">
          {contextOpen && <div className="rn-vibe-context-picker">
            <header><strong>Project context</strong><button type="button" aria-label="Close context picker" onClick={() => setContextOpen(false)}><X size={15}/></button></header>
            <p>Only checked, safe files and selected diagnostics are sent to OpenAI. Approx. {approxTokens.toLocaleString()} tokens.</p>
            <label className="rn-vibe-context-search"><Search size={14}/><input type="search" placeholder="Search files and folders" value={contextSearch} onChange={event => setContextSearch(event.target.value)} aria-label="Search project context"/></label>
            <div className="rn-vibe-context-options">
              {active && safeContextFile(active) && <button type="button" className="rn-vibe-context-action" onClick={() => setContextIds(ids => [...new Set([...ids, active.id])])}><FileCode2 size={14}/>Attach active file <small>{active.name}</small></button>}
              <button type="button" className="rn-vibe-context-action" onClick={captureSelection}><FileCode2 size={14}/>Attach current selection <small>{selectionContext ? "Attached" : "Select text in Source first"}</small></button>
              {project.folders?.filter(folder => folder.toLowerCase().includes(contextSearch.toLowerCase())).map(folder => <label className="rn-vibe-context-row" key={"folder:" + folder}><input type="checkbox" checked={safeFiles.filter(file => file.name.startsWith(folder.replace(/\/$/, "") + "/")).every(file => contextIds.includes(file.id))} onChange={() => toggleFolder(folder)}/><Folder size={14}/><span>{folder}/</span><small>{safeFiles.filter(file => file.name.startsWith(folder.replace(/\/$/, "") + "/")).length} files</small></label>)}
              {safeFiles.filter(file => file.name.toLowerCase().includes(contextSearch.trim().toLowerCase())).map(file => <label className="rn-vibe-context-row" key={file.id}><input type="checkbox" checked={contextIds.includes(file.id)} onChange={() => toggleFile(file.id)}/><FileCode2 size={14}/><span>{file.name}</span></label>)}
              {project.files.filter(file => !safeContextFile(file) && file.name.toLowerCase().includes(contextSearch.trim().toLowerCase())).map(file => <div className="rn-vibe-context-row is-metadata" key={"metadata:" + file.id}><FileCode2 size={14}/><span>{file.name}</span><small>content excluded</small></div>)}
              {includeDiagnostics && diagnostics.map((item, index) => <div className="rn-vibe-context-diagnostic" key={"diagnostic:" + index}><CircleAlert size={14}/><span>{item.kind} · {item.location}</span><button type="button" aria-label="Remove diagnostics from context" onClick={() => setIncludeDiagnostics(false)}><X size={13}/></button></div>)}
              {!includeDiagnostics && diagnostics.length > 0 && <button type="button" className="rn-vibe-context-action" onClick={() => setIncludeDiagnostics(true)}><CircleAlert size={14}/>Attach diagnostics <small>{diagnostics.length} active</small></button>}
              {excludedCount > 0 && <small className="rn-vibe-context-protected">{excludedCount} sensitive or oversized file(s) excluded automatically.</small>}
            </div>
            <footer><button type="button" onClick={() => setContextIds([])}>Clear files</button><button type="button" onClick={() => setContextIds(safeFiles.map(file => file.id))}>Select safe files</button><button type="button" className="is-done" onClick={() => setContextOpen(false)}>Done</button></footer>
          </div>}
          {contextSummary.length > 0 || selectionContext || includeDiagnostics ? <div className="rn-vibe-context-chips">
            {contextSummary.map(name => <button type="button" key={name} title={"Remove " + name} onClick={() => { const file = safeFiles.find(item => item.name === name); if (file) toggleFile(file.id); }}>{name}<X size={11}/></button>)}
            {selectionContext && <button type="button" title={"Selection from " + selectionFile} onClick={() => { setSelectionContext(""); setSelectionFile(""); }}>Selection · {selectionFile}<X size={11}/></button>}
            {includeDiagnostics && <button type="button" onClick={() => setIncludeDiagnostics(false)}>Diagnostics · {diagnostics.length}<X size={11}/></button>}
          </div> : <div className="rn-vibe-context-empty">No project files attached</div>}
          <textarea ref={textarea} aria-label="Message Runium" placeholder="Ask about this project…" rows={1} value={prompt} onChange={event => setPrompt(event.target.value)} onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); }
          }}/>
          <footer>
            <div className="rn-vibe-composer-tools">
              <button type="button" aria-label="Attach context" title="Attach context" aria-expanded={contextOpen} onClick={() => setContextOpen(value => !value)}><Paperclip size={15}/></button>
              <label className="rn-vibe-model-select"><span>Model</span><select aria-label="Model" value={model} onChange={event => setModel(event.target.value)}><option value="gpt-4.1-mini">GPT-4.1 mini</option><option value="gpt-4.1">GPT-4.1</option><option value="o4-mini">o4-mini</option></select></label>
              <span className={"rn-vibe-provider-state " + (configured ? "is-ready" : "")} title={configured ? "Provider credential is configured on the workspace server." : "OpenAI provider configuration is unavailable."}>{configured ? "Connected" : configured === false ? "Not configured" : "Checking"}</span>
            </div>
            <div className="rn-vibe-composer-submit">
              <small>{busy ? "You can prepare a follow-up" : requestTooLarge ? "Context is too large or this conversation is full" : usage || "Enter to send · Shift+Enter for a new line"}</small>
              {busy ? <button type="button" className="is-stop" aria-label="Stop generation" title="Stop generation" onClick={stop}><Square size={13}/></button> :
                <button type="button" className="is-send" aria-label="Send message" title={configured ? requestTooLarge ? "Reduce the context size or start a new conversation" : "Send message" : "OpenAI is not configured for this workspace"} disabled={!prompt.trim() || !configured || requestTooLarge} onClick={() => void send()}><ArrowUp size={17}/></button>}
            </div>
          </footer>
        </section>
      </>}
    </aside>

    {!collapsed && <div className="rn-vibe-chat-resize" role="separator" aria-label="Resize conversation panel" aria-orientation="vertical" aria-valuemin={280} aria-valuemax={620} aria-valuenow={chatSize} aria-valuetext={chatSize + " pixels"} tabIndex={0}
      onPointerDown={event => { const root = event.currentTarget.parentElement?.getBoundingClientRect(); resizeStart.current = { rootLeft: root?.left ?? 0 }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => { if (!resizeStart.current) return; setChatSize(Math.max(280, Math.min(620, event.clientX - resizeStart.current.rootLeft))); }}
      onPointerUp={() => { resizeStart.current = null; }}
      onKeyDown={event => { if (event.key === "ArrowLeft") setChatSize(value => Math.max(280, value - (event.shiftKey ? 48 : 16))); if (event.key === "ArrowRight") setChatSize(value => Math.min(620, value + (event.shiftKey ? 48 : 16))); }}/>
    }

    <main className="rn-vibe-workspace" aria-label="Development workspace">
      <nav className="rn-vibe-surfaces" aria-label="Development surfaces">
        <div aria-label="Development surface">
          <button type="button" aria-pressed={surface === "preview"} onClick={() => setSurfaceView("preview")}>Preview</button>
          <button type="button" aria-pressed={surface === "source"} onClick={() => setSurfaceView("source")}>Source</button>
          <button type="button" aria-label={proposals.length ? "Changes (" + proposals.length + ")" : "Changes"} aria-pressed={surface === "changes"} onClick={() => setSurfaceView("changes")}>Changes{proposals.length ? <small>{proposals.length}</small> : null}</button>
        </div>
        <span className={busy ? "is-running" : ""}>{busy ? "Generating" : surface === "changes" ? proposals.length + " pending" : surface === "source" ? (active?.lang.toUpperCase() ?? "Source") : status}</span>
      </nav>
      {surface === "preview" && <div className="rn-vibe-preview">{preview}</div>}
      {surface === "source" && <div className="rn-vibe-source"><nav aria-label="Project files">{project.files.map(file => <button key={file.id} type="button" aria-current={active?.id === file.id ? "page" : undefined} onClick={() => onSelectFile(file.id)}><FileCode2 size={13}/><span>{file.name}</span></button>)}</nav><section>{active ? renderEditor(active, "vibe-source-" + active.id, true) : <p>No source files in this project.</p>}</section></div>}
      {surface === "changes" && <section className="rn-vibe-changes">
        <header><div><strong>Proposed changes</strong><small>{proposals.length} pending review · current project edits are protected from stale proposals</small></div><div><button type="button" onClick={acceptAll} disabled={!proposals.length}>Accept all</button><button type="button" onClick={rejectAll} disabled={!proposals.length}>Reject all</button></div></header>
        {proposals.length ? proposals.map((proposal, index) => {
          const delta = proposalLineDelta(proposal);
          const diff = proposalDiffRows(proposal);
          const changeName = proposal.op === "rename" ? proposal.path + " → " + proposal.to : proposal.path;
          return <article key={proposal.path + ":" + index}>
            <header><button type="button" className="rn-vibe-file-link" onClick={() => openAffectedFile(proposal)}><FileCode2 size={14}/><strong>{changeName}</strong></button><small>{proposal.op} · <span className="rn-vibe-add-count">+{delta.added}</span> <span className="rn-vibe-remove-count">−{delta.removed}</span>{delta.approximate ? " approx." : ""}</small><button type="button" className="rn-vibe-reject" onClick={() => reject(proposal)}>Reject</button><button type="button" className="rn-vibe-accept" onClick={() => void accept(proposal)}><Check size={13}/>Accept</button></header>
            <pre aria-label={"Diff for " + changeName}>{proposal.op === "package-add" ? <span className="is-added">+ Add dependency {proposal.packageName}</span> : proposal.op === "package-remove" ? <span className="is-removed">− Remove dependency {proposal.packageName}</span> : proposal.op === "rename" ? <span>→ Rename to {proposal.to}</span> : diff.rows.map((row, rowIndex) => row.kind === "skip" ? <span className="is-skip" key={"skip:" + rowIndex}>⋯ {row.skipped} unchanged line(s)</span> : <span className={"is-" + row.kind} key={row.kind + ":" + rowIndex}><small>{row.beforeLine ?? ""}</small><small>{row.afterLine ?? ""}</small><i>{row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " "}</i><code>{row.text || " "}</code></span>)}</pre>
          </article>;
        }) : <div className="rn-vibe-no-changes"><Check size={18}/><strong>No pending changes</strong><p>Ask for a code change. Review it here before applying.</p></div>}
      </section>}
    </main>
  </section>;
}
