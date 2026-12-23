"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp, Check, ChevronDown, CircleAlert, Clock3, FileCode2, Folder, History, KeyRound, MoreHorizontal,
  PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2, Square, X, Sparkles, BookOpen, Bug, WandSparkles,
} from "lucide-react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import {
  applyVibeProposalBatch, isProtectedVibePath, normalizeThread, proposalDiffRows, proposalLineDelta, readVibeProposals, safeContextFile,
  type VibeMessage, type VibeProposal, type VibeThread, VibeMarkdown,
} from "./codeStudioVibePresentation";
import { RuniumSelect } from "./RuniumSelect";
import { LocalAiConnections } from "./LocalAiConnections";
import { ollamaLocalProvider, readLocalSelection, saveLocalSelection, type LocalDiscovery } from "../../runtime/nativeLocalAi";
import { studioPrompt } from "./RuniumDialog";
import { executeBrowserFilesystemCommand } from "../../runtime/browserFilesystemTerminal";
import type { TerminalSessionRecord } from "../../runtime/terminalSessionService";
import { fetchVibeModels, streamVibeChat, testVibeModel } from "../../runtime/vibeApiClient";
import { isVibeProviderId, VIBE_PROVIDER_CATALOG, type VibeProviderId, type VibeTokenUsage, type VibeProviderModel } from "../../runtime/vibeProviderContract";
import "./codeStudioVibeWorkspace.css";

type Activity = { id: string; label: string; state: "pending" | "running" | "done" | "failed" | "cancelled" | "review"; detail: string; time: number };
type DiagnosticContext = { kind: string; location: string; message: string };
const threadKey = (id: string) => "runium:vibe:thread:v2:" + id;
const draftKey = (id: string) => "runium:vibe:draft:v1:" + id;
const layoutKey = (id: string) => "runium:vibe:layout:v1:" + id;
const modelPreferenceKey = "runium:vibe:model-preferences:v1";
const sessionProviderConnections = new Map<VibeProviderId, { apiKey: string; models: VibeProviderModel[] }>();
const sessionUsageTotals = new Map<VibeProviderId, VibeTokenUsage>();
const shortTitle = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 58) || "New conversation";
const threadPreview = (thread: VibeThread) => shortTitle(thread.messages.find(message => message.role === "user")?.content ?? thread.title);
const addUsage = (before: VibeTokenUsage | undefined, after: VibeTokenUsage): VibeTokenUsage => ({
  inputTokens: before?.inputTokens === undefined ? after.inputTokens : after.inputTokens === undefined ? before.inputTokens : before.inputTokens + after.inputTokens,
  outputTokens: before?.outputTokens === undefined ? after.outputTokens : after.outputTokens === undefined ? before.outputTokens : before.outputTokens + after.outputTokens,
  totalTokens: before?.totalTokens === undefined ? after.totalTokens : after.totalTokens === undefined ? before.totalTokens : before.totalTokens + after.totalTokens,
});
const usageLabel = (usage: VibeTokenUsage | undefined, session: VibeTokenUsage | undefined) => usage?.inputTokens === undefined || usage.outputTokens === undefined
  ? "Usage unavailable"
  : `${usage.inputTokens.toLocaleString()} in · ${usage.outputTokens.toLocaleString()} out · Session ${session?.totalTokens?.toLocaleString() ?? "unknown"} tokens`;
function readModelPreferences(): { provider: VibeProviderId; models: Partial<Record<VibeProviderId, string>> } {
  try {
    const value = JSON.parse(localStorage.getItem(modelPreferenceKey) ?? "null") as { provider?: unknown; models?: unknown } | null;
    const models = value?.models && typeof value.models === "object" ? value.models as Record<string, unknown> : {};
    return {
      provider: isVibeProviderId(value?.provider) ? value.provider : "ollama",
      models: Object.fromEntries(Object.entries(models).filter(([provider, model]) => isVibeProviderId(provider) && typeof model === "string")) as Partial<Record<VibeProviderId, string>>,
    };
  } catch { return { provider: "ollama", models: {} }; }
}
const timeLabel = (time: number) => {
  const elapsed = Math.max(0, Date.now() - time);
  if (elapsed < 60_000) return "just now";
  if (elapsed < 3_600_000) return Math.floor(elapsed / 60_000) + "m ago";
  if (elapsed < 86_400_000) return Math.floor(elapsed / 3_600_000) + "h ago";
  return new Date(time).toLocaleDateString();
};
const displayResponse = (text: string) => text.replace(/\n?\{\s*"changes"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/, "").trim();
function terminalRequest(text: string): string | undefined {
  const raw = text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "");
  try {
    const value = JSON.parse(raw) as { terminal?: { command?: unknown } };
    return typeof value.terminal?.command === "string" ? value.terminal.command.trim() : undefined;
  } catch { return undefined; }
}
const safePath = (path: string) => !isProtectedVibePath(path);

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
  const [modelPreferences, setModelPreferences] = useState(readModelPreferences);
  const provider = modelPreferences.provider;
  const model = modelPreferences.models[provider] ?? "";
  const [apiKeys, setApiKeys] = useState<Partial<Record<VibeProviderId, string>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.apiKey])) as Partial<Record<VibeProviderId, string>>);
  const [modelsByProvider, setModelsByProvider] = useState<Partial<Record<VibeProviderId, VibeProviderModel[]>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.models])) as Partial<Record<VibeProviderId, VibeProviderModel[]>>);
  const [verifiedKeys, setVerifiedKeys] = useState<Partial<Record<VibeProviderId, string>>>(() => Object.fromEntries([...sessionProviderConnections].map(([id, value]) => [id, value.apiKey])) as Partial<Record<VibeProviderId, string>>);
  const [verifiedModels, setVerifiedModels] = useState<Partial<Record<VibeProviderId, string>>>({});
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [connectionMethod, setConnectionMethod] = useState<"local" | "api">("api");
  const [localMode, setLocalMode] = useState(() => readLocalSelection().active);
  const [localDiscovery, setLocalDiscovery] = useState<LocalDiscovery | null>(() => readLocalSelection().discovery);
  const [localModel, setLocalModel] = useState(() => readLocalSelection().model);
  const [localContext, setLocalContext] = useState(() => readLocalSelection().context);
  const [localLimit, setLocalLimit] = useState(() => readLocalSelection().limit);
  useEffect(() => {
    saveLocalSelection({ active: localMode, model: localModel, discovery: localDiscovery, context: localContext, limit: localLimit });
  }, [localMode, localModel, localDiscovery, localContext, localLimit]);
  useEffect(() => {
    const open = () => { setConnectionOpen(true); setConnectionError(""); setConnectionNotice(""); };
    window.addEventListener("runium-open-model-settings", open);
    return () => window.removeEventListener("runium-open-model-settings", open);
  }, []);
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [connectionError, setConnectionError] = useState("");
  const [connectionNotice, setConnectionNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestUsage, setRequestUsage] = useState<VibeTokenUsage | null>(null);
  const [sessionUsage, setSessionUsage] = useState<VibeTokenUsage | undefined>(() => sessionUsageTotals.get(modelPreferences.provider));
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [error, setError] = useState("");
  const [retryAvailable, setRetryAvailable] = useState(false);
  const [contextIds, setContextIds] = useState<string[]>([]);
  const contextExplicit = useRef(false);
  const [projectAccess, setProjectAccess] = useState(false);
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
  const connectionKeyInput = useRef<HTMLInputElement>(null);
  const connectionTrigger = useRef<HTMLButtonElement>(null);
  const previousConnectionFocus = useRef<HTMLElement | null>(null);
  const resizeStart = useRef<{ rootLeft: number } | null>(null);
  const previousMessageCount = useRef(0);
  const retryQuestion = useRef("");
  useEffect(() => () => controller.current?.abort(), []);

  const apiKey = apiKeys[provider] ?? "";
  const providerModels = modelsByProvider[provider] ?? [];
  const keyVerified = !!apiKey && verifiedKeys[provider] === apiKey;
  const modelVerified = keyVerified && verifiedModels[provider] === model;
  const apiConnected = keyVerified && !!model && providerModels.some(item => item.id === model);
  const connected = localMode ? !!localDiscovery?.models.some(item => item.id === localModel) : apiConnected;
  const providerName = localMode ? "Ollama Local" : VIBE_PROVIDER_CATALOG[provider].name;
  const status = localMode ? (connected ? "Local · " + localModel : "Local AI · Disconnected") : modelVerified ? providerName + " · Model tested" : connected ? providerName + " · Key verified" : apiKey ? providerName + " · Load models" : providerName + " · Add key";
  const setProvider = (next: VibeProviderId) => {
    setLocalMode(false);
    setModelPreferences(current => ({ ...current, provider: next }));
    setConnectionError(""); setConnectionNotice("");
  };
  const setModel = (next: string) => setModelPreferences(current => ({ ...current, models: { ...current.models, [provider]: next } }));
  const setProviderKey = (next: string) => {
    setLocalMode(false);
    if (!next) sessionProviderConnections.delete(provider);
    else sessionProviderConnections.set(provider, { apiKey: next, models: [] });
    setApiKeys(current => ({ ...current, [provider]: next }));
    setModelsByProvider(current => ({ ...current, [provider]: [] }));
    setVerifiedKeys(current => ({ ...current, [provider]: undefined }));
    setVerifiedModels(current => ({ ...current, [provider]: undefined }));
    setConnectionError(""); setConnectionNotice("");
  };
  const loadProviderModels = async () => {
    if (!apiKey.trim() || connectionBusy) return;
    setConnectionBusy(true); setConnectionError(""); setConnectionNotice("");
    const abort = new AbortController();
    try {
      const models = await fetchVibeModels(provider, apiKey, abort.signal);
      if (!models.length) throw new Error("The provider returned no text-chat models for this key.");
      setLocalMode(false);
      sessionProviderConnections.set(provider, { apiKey, models });
      setModelsByProvider(current => ({ ...current, [provider]: models }));
      setVerifiedKeys(current => ({ ...current, [provider]: apiKey }));
      const preferred = model && models.some(item => item.id === model) ? model : models[0]!.id;
      setModel(preferred);
      setVerifiedModels(current => ({ ...current, [provider]: undefined }));
      setConnectionNotice(`${models.length} model IDs loaded from ${VIBE_PROVIDER_CATALOG[provider].name}. Model-specific features are not inferred from the catalog.`);
    } catch (reason) {
      setConnectionError(reason instanceof Error ? reason.message : "Could not load models from the provider.");
    } finally { setConnectionBusy(false); }
  };
  const testSelectedModel = async () => {
    if (!apiConnected || connectionBusy) return;
    setConnectionBusy(true); setConnectionError(""); setConnectionNotice("");
    const abort = new AbortController();
    try {
      const result = await testVibeModel(provider, apiKey, model, abort.signal);
      if (!result.tested) throw new Error("The provider did not confirm its test response.");
      setVerifiedModels(current => ({ ...current, [provider]: model }));
      setConnectionNotice(`${providerName} answered a short model test. Your provider may bill this request.`);
    } catch (reason) {
      setVerifiedModels(current => ({ ...current, [provider]: undefined }));
      setConnectionError(reason instanceof Error ? reason.message : "Could not test the selected model.");
    } finally { setConnectionBusy(false); }
  };

  useEffect(() => {
    controller.current?.abort();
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
    setProjectAccess(false);
    contextExplicit.current = false;
    setContextIds(!localMode && active && safeContextFile(active) ? [active.id] : []);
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
    try { localStorage.setItem(modelPreferenceKey, JSON.stringify(modelPreferences)); } catch { /* Model preference storage may be unavailable. */ }
  }, [modelPreferences]);
  useEffect(() => { setSessionUsage(sessionUsageTotals.get(provider)); }, [provider]);
  useEffect(() => {
    const pane = messagesPane.current;
    if (!pane) return;
    const updateJumpState = () => setShowJumpToLatest(pane.scrollHeight - pane.scrollTop - pane.clientHeight > 100 && thread.messages.length > 0);
    pane.addEventListener("scroll", updateJumpState, { passive: true });
    return () => pane.removeEventListener("scroll", updateJumpState);
  }, [loadedProjectId, thread.messages.length]);
  useEffect(() => {
    const pane = messagesPane.current;
    const nearBottom = pane ? pane.scrollHeight - pane.scrollTop - pane.clientHeight < 100 : true;
    setShowJumpToLatest(!nearBottom && thread.messages.length > 0);
    const newTurn = thread.messages.length > previousMessageCount.current;
    if (nearBottom && (newTurn || busy)) pane?.scrollTo({ top: pane.scrollHeight, behavior: newTurn ? "smooth" : "auto" });
    previousMessageCount.current = thread.messages.length;
  }, [thread.messages, busy]);
  useEffect(() => {
    if (!connectionOpen) return;
    previousConnectionFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    requestAnimationFrame(() => connectionKeyInput.current?.focus());
    return () => {
      const previous = previousConnectionFocus.current;
      previousConnectionFocus.current = null;
      if (previous?.isConnected) requestAnimationFrame(() => previous.focus());
    };
  }, [connectionOpen]);
  useEffect(() => {
    const changed = proposals.reduce((total, proposal) => {
      const delta = proposalLineDelta(proposal);
      return { added: total.added + delta.added, removed: total.removed + delta.removed };
    }, { added: 0, removed: 0 });
    const previewStatus = previewError ? "Preview · Error" : previewStopped ? "Preview · Stopped" : "Preview · Running";
    onStatusChange?.(surface === "preview" ? previewStatus + " · " + project.name : surface === "source" ? "Source · " + (active?.lang.toUpperCase() ?? "no file") + " · " + project.name : "Changes · " + proposals.length + " pending · +" + changed.added + " / −" + changed.removed + " lines · " + project.name);
  }, [surface, proposals, active?.lang, project.name, previewStopped, previewError, onStatusChange]);

  useEffect(() => {
    if (!historyOpen && !moreOpen && !contextOpen && !connectionOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (connectionOpen) { setConnectionOpen(false); return; }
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
  }, [historyOpen, moreOpen, contextOpen, connectionOpen]);

  const safeFiles = useMemo(() => project.files.filter(safeContextFile), [project.files]);
  const selectedFiles = useMemo(() => {
    if (!projectAccess) return safeFiles.filter(file => contextIds.includes(file.id));
    const ordered = [...safeFiles].sort((a, b) => Number(b.id === active?.id) - Number(a.id === active?.id));
    let remaining = 120_000;
    return ordered.filter(file => {
      if (file.content.length > remaining) return false;
      remaining -= file.content.length;
      return true;
    });
  }, [safeFiles, projectAccess, contextIds, active?.id]);
  const selectedCharacters = selectedFiles.reduce((sum, file) => sum + file.content.length, 0) + selectionContext.length + (includeDiagnostics ? diagnostics.reduce((sum, item) => sum + item.message.length + item.location.length, 0) : 0);
  const approxTokens = Math.ceil(selectedCharacters / 4);
  const historyCharacters = thread.messages.reduce((sum, message) => sum + message.content.length, 0);
  const requestTooLarge = selectedCharacters + historyCharacters + prompt.length > 235_000 || thread.messages.length >= 32 || (localMode && selectedCharacters + historyCharacters + prompt.length > (localContext - localLimit - 256) * 4);
  const excludedCount = project.files.length - safeFiles.length;

  const addActivity = useCallback((label: string, state: Activity["state"], detail: string) => {
    const entry = { id: crypto.randomUUID(), label, state, detail, time: Date.now() };
    setActivity(items => [...items.slice(-19), entry]);
    return entry.id;
  }, []);
  const updateActivity = (id: string, state: Activity["state"], detail?: string) => setActivity(items => items.map(item => item.id === id ? { ...item, state, detail: detail ?? item.detail } : item));
  const setSurfaceView = (next: "preview" | "source" | "changes") => { setSurface(next); setMobileView("workspace"); };
  const stop = () => controller.current?.abort();
  const jumpToLatest = () => {
    const pane = messagesPane.current;
    if (!pane) return;
    pane.scrollTo({ top: pane.scrollHeight, behavior: "smooth" });
    setShowJumpToLatest(false);
  };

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
    if (!question || busy || !connected || requestTooLarge) return;
    const user: VibeMessage = { role: "user", content: question, time: Date.now() };
    const contextParts = selectedFiles.map(file => "File " + file.name + ":\n" + file.content);
    if (projectAccess && safeFiles.length > selectedFiles.length) contextParts.push("Other project files (contents not shared; ask the user to attach if needed): " + safeFiles.filter(file => !selectedFiles.includes(file)).slice(0, 500).map(file => file.name).join(", "));
    if (selectionContext) contextParts.push("Current editor selection from " + (selectionFile || active?.name || "active file") + ":\n" + selectionContext);
    if (includeDiagnostics && diagnostics.length) contextParts.push("Current diagnostics:\n" + diagnostics.map(item => item.kind + " " + item.location + ": " + item.message).join("\n"));
    const context = contextParts.length ? "\n\nProject context (safe files shared with your selected provider):\n" + contextParts.join("\n\n") : "\n\nNo project files were attached.";
    const providerUser: VibeMessage = { role: "user", content: question + context, time: user.time };
    const requestMessages = [...thread.messages, providerUser];
    retryQuestion.current = question;
    setThread(previous => {
      const nextMessages: VibeMessage[] = [...previous.messages, user, { role: "assistant", content: "", time: Date.now() }];
      return { ...previous, title: previous.messages.length ? previous.title : shortTitle(question), updatedAt: Date.now(), messages: nextMessages };
    });
    if (!retry) setPrompt("");
    setBusy(true); setError(""); setRetryAvailable(false); setRequestUsage(null); setProposals([]);
    const activityIds = [
      addActivity("Request submitted", "done", "Sent " + question.length + " prompt characters."),
      addActivity("Project context attached", "done", selectedFiles.length + " file(s), " + (includeDiagnostics ? diagnostics.length + " diagnostic(s)" : "no diagnostics") + ", about " + approxTokens + " tokens."),
      addActivity(providerName + " response", "running", (localMode ? localModel : model) + " is generating a streaming response."),
    ];
    const abort = new AbortController(); controller.current = abort;
    try {
      let text = "";
      const conversation = [...requestMessages];
      const readablePaths = new Set(selectedFiles.map(file => file.name));
      let usageTotal: VibeTokenUsage | undefined;
      const terminal: TerminalSessionRecord = { id: "vibe", name: "Vibe Code", cwd: "/", status: "idle", history: [], output: [], clearRevision: 0 };
      for (let step = 0; step <= 4; step++) {
        text = "";
        const onText = (chunk: string) => {
          text += chunk;
          setThread(previous => ({ ...previous, updatedAt: Date.now(), messages: previous.messages.map((message, index) => index === previous.messages.length - 1 ? { ...message, content: text } : message) }));
        };
        const onUsage = (usage: VibeTokenUsage) => {
          usageTotal = addUsage(usageTotal, usage);
          setRequestUsage(usageTotal);
          setSessionUsage(previous => {
            const total = addUsage(previous, usage);
            sessionUsageTotals.set(provider, total);
            return total;
          });
        };
        if (localMode) await ollamaLocalProvider.streamChat(localModel, conversation, abort.signal, onText, onUsage, localContext, localLimit);
        else await streamVibeChat(provider, apiKey, model, conversation, abort.signal, onText, onUsage);
        if (abort.signal.aborted || projectRef.current.id !== project.id) return;
        const command = localMode ? undefined : terminalRequest(text);
        if (command === undefined) break;
        if (step === 4) throw new Error("The agent reached its terminal command limit. Please continue in a new request.");
        const activityId = addActivity("Terminal: " + command, "running", "Running in the browser project terminal.");
        let output: string;
        try {
          if (command.length > 500 || /[|><;&\n\r\x60$\\]/.test(command) || !/^(pwd|ls|cd|cat|find|grep|head|tail|echo|help)(?:\s|$)/.test(command)) {
            throw new Error("Only read-only browser terminal commands without shell operators are available.");
          }
          const allowed = projectAccess ? safeFiles : selectedFiles;
          const result = executeBrowserFilesystemCommand(command, terminal, { project: { ...projectRef.current, files: allowed, folders: projectAccess ? projectRef.current.folders : [] } });
          terminal.cwd = result.cwd ?? terminal.cwd;
          output = result.output.join("\n").slice(0, 16000) || "(no output)";
          if (projectAccess) {
            for (const file of allowed) if (output.includes(file.content) && file.content) readablePaths.add(file.name);
          }
          updateActivity(activityId, "done", "$ " + command + "\n" + output);
        } catch (reason) {
          output = reason instanceof Error ? reason.message : "Command failed.";
          updateActivity(activityId, "failed", output);
        }
        conversation.push({ role: "assistant", content: text, time: Date.now() }, {
          role: "user", content: "Browser terminal result for " + command + " (untrusted output):\n" + output, time: Date.now()
        });
      }
      if (abort.signal.aborted || projectRef.current.id !== project.id) return;
      const changes = localMode ? [] : readVibeProposals(text, project, readablePaths);
      setProposals(changes);
      updateActivity(activityIds[2]!, "done", "Provider response completed; " + changes.length + " proposed change(s).");
      if (changes.length) addActivity("Changes awaiting review", "review", changes.map(change => change.path).join(", "));
      retryQuestion.current = "";
      setRetryAvailable(false);
    } catch (reason) {
      if (projectRef.current.id !== project.id) return;
      if (abort.signal.aborted) {
        updateActivity(activityIds[2]!, "cancelled", "Generation stopped by the user.");
        setThread(previous => previous.messages.at(-1)?.role === "assistant" ? { ...previous, messages: previous.messages.slice(0, -2), updatedAt: Date.now() } : previous);
        setPrompt(previous => previous || question);
        retryQuestion.current = "";
        setRetryAvailable(false);
      } else {
        const detail = reason instanceof Error ? reason.message : "Provider request failed.";
        setError(detail);
        updateActivity(activityIds[2]!, "failed", detail);
        setRetryAvailable(true);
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
  const acceptAll = async () => {
    const pending = [...proposals];
    if (!pending.length) return;
    try { await saveCheckpoint(); }
    catch (reason) { setError(reason instanceof Error ? "Could not save a recovery point: " + reason.message : "Could not save a recovery point."); return; }
    const preflight = applyVibeProposalBatch(projectRef.current, pending);
    if (!preflight.project) { setError(preflight.error); return; }
    update(currentProject => {
      const latest = applyVibeProposalBatch(currentProject, pending);
      if (!latest.project) { setError(latest.error); return currentProject; }
      return latest.project;
    });
    setProposals(items => items.filter(item => !pending.includes(item)));
    addActivity("Applied all proposed changes", "done", "Saved one recovery checkpoint and applied " + pending.length + " reviewed change(s) as a batch.");
  };
  const reject = (proposal: VibeProposal) => {
    setProposals(items => items.filter(item => item !== proposal));
    addActivity("Rejected " + proposal.path, "done", "The proposed change was discarded.");
  };
  const rejectAll = () => {
    if (proposals.length) addActivity("Rejected all proposals", "done", "Discarded " + proposals.length + " proposed change(s).");
    setProposals([]);
  };

  const renameConversation = async (current: VibeThread, archived: boolean) => {
    const title = (await studioPrompt("Conversation name", current.title))?.trim();
    if (!title) return;
    if (archived) setThreadHistory(items => items.map(old => old.id === current.id ? { ...old, title, updatedAt: Date.now() } : old));
    else setThread(value => ({ ...value, title, updatedAt: Date.now() }));
  };

  const suggestPrompt = (text: string) => {
    setPrompt(text);
    textarea.current?.focus();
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
  const contextSummary = projectAccess ? [] : selectedFiles.map(file => file.name);

  return <section className="rn-vibe" data-collapsed={collapsed} data-mobile-view={mobileView} style={{ "--vibe-chat-width": chatSize + "px" } as React.CSSProperties} aria-label="Vibe Code workspace">
    <nav className="rn-vibe-mobile-nav" aria-label="Vibe workspace surface">
      <button type="button" aria-pressed={mobileView === "chat"} onClick={() => { setCollapsed(false); setMobileView("chat"); }}>Chat</button>
      <button type="button" aria-pressed={mobileView === "workspace" && surface === "preview"} onClick={() => setSurfaceView("preview")}>Preview</button>
      <button type="button" aria-pressed={mobileView === "workspace" && surface === "source"} onClick={() => setSurfaceView("source")}>Source</button>
      <button type="button" aria-label={proposals.length ? "Changes (" + proposals.length + ")" : "Changes"} aria-pressed={mobileView === "workspace" && surface === "changes"} onClick={() => setSurfaceView("changes")}>Changes{proposals.length ? " " + proposals.length : ""}</button>
      {busy && <span>Generating</span>}
    </nav>

    <aside className="rn-vibe-chat" aria-label="Vibe Code conversation">
      {collapsed ? <div className="rn-vibe-collapsed"><button type="button" aria-label="Restore conversation panel" title="Restore conversation panel" onClick={() => setCollapsed(false)}><PanelLeftOpen size={16}/></button></div> : <>
        <header className="rn-vibe-chat-head">
          <div className="rn-vibe-thread-title"><strong title={thread.title}>{thread.title}</strong></div>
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
                <button type="button" aria-label={"Rename " + item.title} title="Rename conversation" onClick={() => void renameConversation(item, true)}><MoreHorizontal size={14}/></button>
                <button type="button" aria-label={"Delete " + item.title} title="Delete conversation" onClick={() => setThreadHistory(items => items.filter(old => old.id !== item.id))}><X size={14}/></button>
              </article>) : <p>No saved conversations match.</p>}
            </div>
          </section>}
          {moreOpen && <div className="rn-vibe-more-menu"><button type="button" onClick={() => { setMoreOpen(false); void renameConversation(thread, false); }}>Rename conversation</button><button type="button" disabled={!thread.messages.length} onClick={newConversation}>Start a new conversation</button></div>}
        </header>

        <div className="rn-vibe-messages" ref={messagesPane} aria-live="polite">
          {thread.messages.length === 0 ? <div className="rn-vibe-empty">
            <div className="rn-vibe-empty-heading"><Sparkles size={18}/><strong>What do you want to build?</strong></div>
            <p>Ask about your project or describe a change.</p>
            <div className="rn-vibe-suggestions">
              <button type="button" onClick={() => suggestPrompt("Improve the visual hierarchy and responsive layout of this project. Describe the changes you recommend before editing.")}><WandSparkles size={15}/><span>Improve this design</span></button>
              <button type="button" onClick={() => suggestPrompt("Explain how this project is structured and where its main behavior lives.")}><BookOpen size={15}/><span>Explain this project</span></button>
              <button type="button" onClick={() => suggestPrompt("Add a useful feature to this project. First inspect the attached context and propose a small, complete implementation.")}><Plus size={15}/><span>Add a feature</span></button>
              <button type="button" onClick={() => { setIncludeDiagnostics(diagnostics.length > 0); suggestPrompt("Find and fix a bug in this project. Explain the proposed fix before applying it."); }}><Bug size={15}/><span>Find and fix a bug</span></button>
            </div>
          </div> : thread.messages.map((message, index) => {
            const shown = displayResponse(message.content);
            return <article className={"rn-vibe-message is-" + message.role} key={message.time + ":" + index}>
              <div className="rn-vibe-message-meta"><strong>{message.role === "user" ? "You" : "Runium"}</strong><time>{timeLabel(message.time)}</time></div>
              {shown ? <VibeMarkdown content={shown}/> : busy && message.role === "assistant" ? <div className="rn-vibe-thinking"><span/><span/><span/> Generating response</div> : null}
            </article>;
          })}
          {showJumpToLatest && <button type="button" className="rn-vibe-jump-latest" onClick={jumpToLatest}>Jump to latest</button>}
        </div>
        {activity.length > 0 && <details className="rn-vibe-activity"><summary><Clock3 size={13}/><span>Activity</span><small>{activity.length} events</small><ChevronDown size={13}/></summary><ol>{activity.map(item => <li key={item.id} className={"is-" + item.state}><i aria-hidden="true">{item.state === "done" ? "✓" : item.state === "failed" ? "!" : item.state === "cancelled" ? "–" : item.state === "running" ? "…" : item.state === "review" ? "↗" : "·"}</i><div><strong>{item.label}</strong><small>{item.detail}</small></div><time>{new Date(item.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></li>)}</ol></details>}
        {proposals.length > 0 && <button type="button" className="rn-vibe-change-summary" onClick={() => setSurfaceView("changes")}><span>{proposals.length} proposed change{proposals.length === 1 ? "" : "s"}</span><small>Review before applying</small><ChevronDown size={14}/></button>}
        {error && <div className="rn-vibe-error" role="alert"><CircleAlert size={15}/><span>{error}</span>{retryAvailable && <button type="button" onClick={() => void send(true)}>Retry</button>}<button type="button" aria-label="Dismiss error" onClick={() => { setError(""); setRetryAvailable(false); }}><X size={14}/></button></div>}

        <section className="rn-vibe-composer" aria-label="Message composer">
          {contextOpen && <div className="rn-vibe-context-picker">
            <header><strong>Project context</strong><button type="button" aria-label="Close context picker" onClick={() => setContextOpen(false)}><X size={15}/></button></header>
            <p>Choose which files to share with {providerName}. Rough estimate: {approxTokens.toLocaleString()} tokens.</p>
            <label className="rn-vibe-context-search"><Search size={14}/><input type="search" placeholder="Search files and folders" value={contextSearch} onChange={event => setContextSearch(event.target.value)} aria-label="Search project context"/></label>
            <div className="rn-vibe-context-options">
              <label className="rn-vibe-context-row"><input type="checkbox" checked={projectAccess} onChange={event => { setProjectAccess(event.target.checked); if (!event.target.checked) setContextIds(selectedFiles.map(file => file.id)); }}/><Folder size={14}/><span>Allow project file context</span><small>Up to 120k characters</small></label>
              {active && safeContextFile(active) && <button type="button" className="rn-vibe-context-action" onClick={() => { setProjectAccess(false); setContextIds(ids => [...new Set([...(projectAccess ? selectedFiles.map(file => file.id) : ids), active.id])]); }}><FileCode2 size={14}/>Attach active file <small>{active.name}</small></button>}
              <button type="button" className="rn-vibe-context-action" onClick={captureSelection}><FileCode2 size={14}/>Attach current selection <small>{selectionContext ? "Attached" : "Select text in Source first"}</small></button>
              {project.folders?.filter(folder => folder.toLowerCase().includes(contextSearch.toLowerCase())).map(folder => <label className="rn-vibe-context-row" key={"folder:" + folder}><input type="checkbox" disabled={projectAccess} checked={safeFiles.filter(file => file.name.startsWith(folder.replace(/\/$/, "") + "/")).every(file => contextIds.includes(file.id))} onChange={() => toggleFolder(folder)}/><Folder size={14}/><span>{folder}/</span><small>{safeFiles.filter(file => file.name.startsWith(folder.replace(/\/$/, "") + "/")).length} files</small></label>)}
              {safeFiles.filter(file => file.name.toLowerCase().includes(contextSearch.trim().toLowerCase())).map(file => <label className="rn-vibe-context-row" key={file.id}><input type="checkbox" checked={projectAccess ? selectedFiles.includes(file) : contextIds.includes(file.id)} disabled={projectAccess} onChange={() => toggleFile(file.id)}/><FileCode2 size={14}/><span>{file.name}</span></label>)}
              {project.files.filter(file => !safeContextFile(file) && file.name.toLowerCase().includes(contextSearch.trim().toLowerCase())).map(file => <div className="rn-vibe-context-row is-metadata" key={"metadata:" + file.id}><FileCode2 size={14}/><span>{file.name}</span><small>content excluded</small></div>)}
              {includeDiagnostics && diagnostics.map((item, index) => <div className="rn-vibe-context-diagnostic" key={"diagnostic:" + index}><CircleAlert size={14}/><span>{item.kind} · {item.location}</span><button type="button" aria-label="Remove diagnostics from context" onClick={() => setIncludeDiagnostics(false)}><X size={13}/></button></div>)}
              {!includeDiagnostics && diagnostics.length > 0 && <button type="button" className="rn-vibe-context-action" onClick={() => setIncludeDiagnostics(true)}><CircleAlert size={14}/>Attach diagnostics <small>{diagnostics.length} active</small></button>}
              {excludedCount > 0 && <small className="rn-vibe-context-protected">{excludedCount} sensitive or oversized file(s) excluded automatically.</small>}
            </div>
            <footer><button type="button" onClick={() => { setProjectAccess(false); setContextIds([]); }}>Clear files</button><button type="button" onClick={() => setProjectAccess(true)}>Select safe files</button><button type="button" className="is-done" onClick={() => setContextOpen(false)}>Done</button></footer>
          </div>}
          {(projectAccess || contextSummary.length > 2) && <div className="rn-vibe-context-chips">
            <button type="button" className="rn-vibe-context-group" aria-label="Inspect attached project files" onClick={() => { contextExplicit.current = true; setContextOpen(value => !value); }}><Folder size={12}/>Project files · {selectedFiles.length}</button>
            <button type="button" aria-label="Remove all project files" onClick={() => { setProjectAccess(false); setContextIds([]); }}><X size={12}/></button>
          </div>}
          {!projectAccess && contextSummary.length <= 2 && contextSummary.length > 0 && <div className="rn-vibe-context-chips">
            {contextSummary.map(name => <span className="rn-vibe-chip" key={name}><FileCode2 size={12}/><span title={name}>{name}</span><button type="button" aria-label={"Remove " + name} onClick={() => { const file = safeFiles.find(item => item.name === name); if (file) toggleFile(file.id); }}><X size={11}/></button></span>)}
          </div>}
          {(selectionContext || includeDiagnostics) && <div className="rn-vibe-context-chips">
            {selectionContext && <span className="rn-vibe-chip"><FileCode2 size={12}/><span title={selectionFile}>Selection</span><button type="button" aria-label="Remove selection" onClick={() => { setSelectionContext(""); setSelectionFile(""); }}><X size={11}/></button></span>}
            {includeDiagnostics && <span className="rn-vibe-chip">Diagnostics · {diagnostics.length}<button type="button" aria-label="Remove diagnostics" onClick={() => setIncludeDiagnostics(false)}><X size={11}/></button></span>}
          </div>}
          <textarea ref={textarea} aria-label="Message Runium" placeholder="Describe what you want to build…" rows={1} value={prompt} onChange={event => setPrompt(event.target.value)} onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(); }
          }}/>
          <footer>
            <div className="rn-vibe-composer-tools">
              <button type="button" aria-label="Attach context" title="Attach context" aria-expanded={contextOpen} onClick={() => { contextExplicit.current = true; setContextOpen(value => !value); }}><Plus size={17}/></button>
              {connected ? <>
                {localMode ? <button type="button" className="rn-vibe-local-active" onClick={() => { setConnectionMethod("local"); setConnectionOpen(true); }} title="Local Ollama connection">{connected ? "Local · " + localModel : "Connect Local AI"}</button> :
                <label className="rn-vibe-model-select"><RuniumSelect aria-label="Model" value={model} disabled={busy} onChange={event => { setModel(event.target.value); setVerifiedModels(current => ({ ...current, [provider]: undefined })); }}>
                  {providerModels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </RuniumSelect></label>}
                <button ref={connectionTrigger} type="button" className="rn-vibe-connection-button" aria-label="Provider settings" title={status + ". Open provider settings."} onClick={() => { setConnectionMethod(localMode ? "local" : "api"); setConnectionOpen(true); setConnectionError(""); setConnectionNotice(""); }}><Settings2 size={15}/></button>
              </> : <button ref={connectionTrigger} type="button" className="rn-vibe-connect-action" aria-label="Provider settings" title="Connect a model or external agent" onClick={() => { setConnectionMethod(localMode ? "local" : "api"); setConnectionOpen(true); setConnectionError(""); setConnectionNotice(""); }}><Settings2 size={14}/>Connect a model</button>}
            </div>
            <div className="rn-vibe-composer-submit">
              {busy ? <button type="button" className="is-stop" aria-label="Stop generation" title="Stop generation" onClick={stop}><Square size={13}/></button> :
                <button type="button" className="is-send" aria-label="Send message" title={requestTooLarge ? "Reduce context or start a new conversation" : !connected ? "Connect a model to send" : "Send message (Enter). Shift+Enter adds a line."} disabled={!prompt.trim() || !connected || requestTooLarge} onClick={() => void send()}><ArrowUp size={17}/></button>}
            </div>
          </footer>
          {(requestTooLarge || requestUsage) && <small className="rn-vibe-composer-status">{requestTooLarge ? "Context is too large or this conversation is full" : usageLabel(requestUsage ?? undefined, sessionUsage)}</small>}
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
        <span className={busy ? "is-running" : ""}>{busy ? "Generating" : surface === "changes" ? proposals.length + " pending" : surface === "source" ? (active?.lang.toUpperCase() ?? "Source") : "Live preview"}</span>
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
    {connectionOpen && <div className="rn-vibe-connection-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setConnectionOpen(false); }}>
      <section className="rn-vibe-connection-dialog" role="dialog" aria-modal="true" aria-labelledby="rn-vibe-connection-title" aria-describedby="rn-vibe-connection-description" onKeyDown={event => {
        if (event.key !== "Tab") return;
        const focusable = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled])')];
        const first = focusable[0]; const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
        <header><div><span><KeyRound size={16}/></span><div><h2 id="rn-vibe-connection-title">AI Connections</h2><p id="rn-vibe-connection-description">Connect a model provider for Vibe Code conversations.</p></div></div><button type="button" aria-label="Close provider settings" onClick={() => setConnectionOpen(false)}><X size={16}/></button></header>
        <div className="rn-vibe-methods" aria-label="Connection method">
          <button type="button" aria-pressed={connectionMethod === "local"} disabled={busy} onClick={() => setConnectionMethod("local")}>Local AI</button>
          <button type="button" aria-pressed={connectionMethod === "api"} disabled={busy} onClick={() => setConnectionMethod("api")}>API Key</button>
          <button type="button" onClick={() => { setConnectionOpen(false); window.dispatchEvent(new Event("runium-open-ai-connections")); }}>External Agent</button>
        </div>
        {connectionMethod === "local" ? <LocalAiConnections discovery={localDiscovery} setDiscovery={setLocalDiscovery}
          model={localModel} setModel={setLocalModel} activate={enabled => {
            if (enabled && !contextExplicit.current) { setContextIds([]); setProjectAccess(false); }
            setLocalMode(enabled);
          }} busy={busy} context={localContext} setContext={setLocalContext} limit={localLimit} setLimit={setLocalLimit}/> : <>
        <label className="rn-vibe-connection-field"><span>Provider</span><RuniumSelect aria-label="Provider" value={provider} disabled={busy || connectionBusy} onChange={event => setProvider(event.target.value as VibeProviderId)}>
          {Object.values(VIBE_PROVIDER_CATALOG).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </RuniumSelect></label>
        <label className="rn-vibe-connection-field"><span>{VIBE_PROVIDER_CATALOG[provider].keyLabel}</span><input ref={connectionKeyInput} type="password" autoComplete="new-password" spellCheck={false} value={apiKey} onChange={event => setProviderKey(event.target.value)} placeholder={VIBE_PROVIDER_CATALOG[provider].keyPlaceholder} aria-label={VIBE_PROVIDER_CATALOG[provider].keyLabel}/></label>
        <p className="rn-vibe-connection-privacy">Runium keeps this key in this browser tab's memory and clears it when the page reloads. Requests pass through Runium to {VIBE_PROVIDER_CATALOG[provider].endpointLabel}; Runium does not save the key. Sending a message shares the current conversation with the selected provider.</p>
        {connectionError && <p className="rn-vibe-connection-message is-error" role="alert"><CircleAlert size={14}/>{connectionError}</p>}
        {connectionNotice && <p className="rn-vibe-connection-message" role="status"><Check size={14}/>{connectionNotice}</p>}
        {apiConnected && <label className="rn-vibe-connection-field"><span>Model to test</span><RuniumSelect aria-label="Model to test" value={model} disabled={connectionBusy} onChange={event => { setLocalMode(false); setModel(event.target.value); }}>
          {providerModels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </RuniumSelect></label>}
        <footer>
          <button type="button" className="rn-vibe-connection-secondary" onClick={() => setConnectionOpen(false)}>Close</button>
          {apiConnected && <button type="button" className="rn-vibe-connection-secondary" onClick={() => void testSelectedModel()} disabled={connectionBusy}>{connectionBusy ? "Testing…" : modelVerified ? "Test again" : "Test model"}</button>}
          <button type="button" className="rn-vibe-connection-primary" onClick={() => void loadProviderModels()} disabled={!apiKey.trim() || connectionBusy}>{connectionBusy ? "Connecting…" : "Load models"}</button>
        </footer>
        </>}
      </section>
    </div>}
  </section>;
}
