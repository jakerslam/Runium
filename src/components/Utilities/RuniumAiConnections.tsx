"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, CircleAlert, Folder, Plug, X } from "lucide-react";
import { AiBrandMark } from "./AiBrandMark";
import { AgentSelector, ProviderPanel, SetupGuide, WorkspaceAccess, permissionLabels, type AgentChoice, type ConnectionKind } from "./AiConnectionPanels";
import { ConnectionCategories, GeminiMark, ProviderPicker } from "./ConnectionPicker";
import { VIBE_PROVIDER_CATALOG } from "../../runtime/vibeProviderContract";
import { McpToolPanel } from "./McpToolPanel";
import { isVibeProviderId } from "../../runtime/vibeProviderContract";
import { LocalAiConnections } from "./LocalAiConnections";
import type { VibeConnections } from "./useVibeConnections";
import "./aiConnections.css";
import { modes, type ConnectionMode } from "../../../mcp/registry.mjs";
import { RuniumSelect } from "./RuniumSelect";
import { RuniumMcpWorkspace, type McpWorkspaceHost } from "../../runtime/runiumMcpWorkspace";
import { releaseCompanionSession } from "../../runtime/companionSessionRelease";
import { parseCompanionDiscovery, newConnectionKey, validCompanionPort, type CompanionDiscovery } from "../../runtime/companionDiscovery";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { getTools, subscribeTools } from "../../runtime/runiumMcpTools";

type Agent = { id: string; name: string; mode: ConnectionMode | null; createdAt: number; lastActivity: number };
type Pending = Array<ReturnType<RuniumMcpWorkspace["pending"]>[number] & { agentId: string; agentName: string }>;
type Connection = { base: string; token: string; agents: Map<string, RuniumMcpWorkspace>; alive: boolean; expires: number };
type EventItem = { time: number; name: string; outcome: string };
const agentPreference = "runium:ai-connection-agent:v1";
function preferredAgent(): AgentChoice {
  try {
    const saved = localStorage.getItem(agentPreference);
    if (saved === "Codex" || saved === "Claude Code" || saved === "Cursor" || saved === "Antigravity" || saved === "Other MCP") return saved;
  } catch { /* Preferences are optional. */ }
  return "Codex";
}

export function RuniumAiConnections({ project, host, modelConnection, onAgentStatus }: { project: SandboxProject; host: McpWorkspaceHost; modelConnection: VibeConnections; onAgentStatus(value: string): void }) {
  const connectedTools = useSyncExternalStore(subscribeTools, getTools).filter(item => item.projectId === project.id);
  const hostRef = useRef(host); hostRef.current = host;
  const connection = useRef<Connection | null>(null);
  const [open, setOpen] = useState(false);
  const [omniRouteAvailable, setOmniRouteAvailable] = useState(false);
  const [freeAiAvailable, setFreeAiAvailable] = useState(false);
  useEffect(() => {
    if (!open) { setOmniRouteAvailable(false); setFreeAiAvailable(false); return; }
    const controller = new AbortController();
    void fetch("/api/vibe", { signal: controller.signal, cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then((data: { providers?: { id?: string }[] } | null) => {
        if (!controller.signal.aborted) {
          setOmniRouteAvailable(!!data?.providers?.some(p => p.id === "omniroute"));
          setFreeAiAvailable(!!data?.providers?.some(p => p.id === "freeai"));
        }
      }).catch(() => { if (!controller.signal.aborted) setOmniRouteAvailable(false); });
    return () => controller.abort();
  }, [open]);
  useEffect(() => {
    const url = new URL(window.location.href);
    const target = url.searchParams.get("connect");
    if (!target) return;
    if (isVibeProviderId(target)) { modelConnection.setProvider(target); setProviderChosen(true); setKind("model"); setOpen(true); }
    else if (target === "tools" || target === "agent" || target === "model" || target === "local") { setKind(target); setOpen(true); }
    else return;
    url.searchParams.delete("connect");
    window.history.replaceState(window.history.state, "", url);
    // Open the requested connection once on workspace entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [kind, setKind] = useState<ConnectionKind | "home">("home");
  const [providerChosen, setProviderChosen] = useState(false);
  const [agentStage, setAgentStage] = useState<"choose" | "setup" | "access">("choose");
  const [footerTarget, setFooterTarget] = useState<HTMLElement | null>(null);
  const [agent, setAgent] = useState<AgentChoice>(preferredAgent);
  const [port, setPort] = useState("43127");
  const [expiresAt, setExpiresAt] = useState(0);
  const [code, setCode] = useState("");
  const [discovery, setDiscovery] = useState<CompanionDiscovery | null>(null);
  const [discoveryState, setDiscoveryState] = useState<"idle" | "checking" | "found" | "unavailable">("idle");
  const discoveryAbort = useRef<AbortController | null>(null);
  const [mode, setMode] = useState<ConnectionMode>("read");
  const [status, setStatus] = useState("Disconnected");
  const [error, setError] = useState("");
  const [agents, setAgents] = useState<Agent[]>([]);
  const [grants, setGrants] = useState<Record<string, ConnectionMode>>({});
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pending, setPending] = useState<Pending>([]);
  const pairAbort = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const addEvent = (name: string, outcome: string) => setEvents(old => [{ time: Date.now(), name, outcome }, ...old].slice(0, 30));
  const post = async (base: string, endpoint: string, data: unknown, token?: string, signal?: AbortSignal) => {
    let response: Response;
    try {
      response = await fetch(base + endpoint, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(data), signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000), cache: "no-store" });
    } catch (reason) {
      if (reason instanceof TypeError) throw new Error("Cannot reach the local companion. Check its port and allow this site to access the local network in browser site settings.");
      if (reason instanceof Error && reason.name === "TimeoutError") throw new Error("The companion did not respond in time. Check that it is running and retry.");
      throw reason;
    }
    const result = await response.json();
    if (!response.ok) {
      if (endpoint === "/pair" && response.status === 403 && /pairing code/i.test(result.error ?? ""))
        throw new Error("The pairing code is invalid or expired. Run runium-mcp pair for a fresh code, then retry.");
      if (response.status === 403 && endpoint !== "/pair") throw new Error("Workspace authorization expired. Generate a new pairing code and reconnect.");
      if (endpoint === "/connection-request" && response.status === 409 && /already paired/i.test(result.error ?? ""))
        throw new Error("Another workspace is connected. Disconnect it in its tab, or retry after 15 seconds if that tab closed.");
      throw new Error(result.error || "Connection failed. Check the companion and retry.");
    }
    return result;
  };
  const detect = async (candidate: string) => {
    discoveryAbort.current?.abort();
    setDiscovery(null);
    if (!validCompanionPort(candidate)) { setDiscoveryState("unavailable"); return; }
    const controller = new AbortController();
    discoveryAbort.current = controller;
    setDiscoveryState("checking");
    try {
      const result = await post("http://127.0.0.1:" + candidate, "/discover", {}, undefined, controller.signal);
      const found = parseCompanionDiscovery(result);
      if (!controller.signal.aborted) {
        setDiscovery(found);
        setDiscoveryState(found ? "found" : "unavailable");
      }
    } catch {
      if (!controller.signal.aborted) { setDiscoveryState("unavailable"); }
    }
  };
  useEffect(() => {
    if (open && kind === "agent" && agentStage === "setup" && !connection.current) void detect(port);
    return () => discoveryAbort.current?.abort();
    // A custom port is checked explicitly after editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind, agentStage, project.id]);
  const disconnect = () => {
    const c = connection.current;
    if (c) { c.alive = false; for (const workspace of c.agents.values()) workspace.close(); c.agents.clear(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    setStatus("Disconnected"); setExpiresAt(0); setPending([]); setAgents([]); setGrants({});
  };
  useEffect(() => {
    const show = (event: Event) => {
      const target = (event as CustomEvent<ConnectionKind | "home">).detail ?? "home";
      trigger.current = document.activeElement as HTMLElement; setKind(target);
      setProviderChosen(target === "model" && !!modelConnection.connectionIssue);
      setAgentStage("choose"); setError(""); setOpen(true);
    };
    window.addEventListener("runium-open-ai-connections", show);
    return () => window.removeEventListener("runium-open-ai-connections", show);
  }, [modelConnection.connectionIssue]);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  useEffect(() => {
    const releaseOnExit = () => {
      pairAbort.current?.abort();
      discoveryAbort.current?.abort();
      const c = connection.current;
      if (!c) return;
      c.alive = false;
      for (const workspace of c.agents.values()) workspace.close();
      c.agents.clear();
      connection.current = null;
      releaseCompanionSession(c.base, c.token);
      setStatus("Disconnected"); setExpiresAt(0); setPending([]); setAgents([]); setGrants({});
    };
    window.addEventListener("pagehide", releaseOnExit);
    return () => window.removeEventListener("pagehide", releaseOnExit);
  }, []);
  useEffect(() => {
    setStatus("Disconnected"); setExpiresAt(0); setPending([]); setAgents([]); setGrants({}); setCode(""); setError(""); setEvents([]); setMode("read");
    return () => {
      const c = connection.current;
      if (c) { c.alive = false; for (const workspace of c.agents.values()) workspace.close(); c.agents.clear(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    };
  }, [project.id]);
  useEffect(() => {
    const connected = agents.filter(agent => agent.mode);
    onAgentStatus(status === "Connected" ? connected.length ? "Workspace paired · " + connected.length + " agent" + (connected.length === 1 ? "" : "s") : "Workspace paired" : "");
  }, [status, agents, onAgentStatus]);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => {
      const c = connection.current;
      if (c && Date.now() >= c.expires) {
        c.alive = false; for (const workspace of c.agents.values()) workspace.close(); c.agents.clear(); connection.current = null;
        setStatus("Expired"); setPending([]); setAgents([]); setGrants({});
        setError("The connection expired. Generate a new pairing code and reconnect.");
      }
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt]);
  const pair = async (localApproval = false) => {
    setError("");
    if (!validCompanionPort(port) || (localApproval ? !discovery : !/^[a-f0-9]{64}$/.test(code.trim()))) { setError("Enter a valid port and the 64-character pairing code."); return; }
    const projectId = project.id;
    const base = "http://127.0.0.1:" + port;
    setStatus("Connecting");
    const controller = new AbortController();
    pairAbort.current = controller;
    try {
      let result;
      if (localApproval && discovery) {
        const key = newConnectionKey();
        const instanceId = discovery.instanceId;
        try {
          await post(base, "/connection-request", { key, instanceId, projectId, name: project.name, mode }, undefined, controller.signal);
          const deadline = Date.now() + 120000;
          while (!controller.signal.aborted && Date.now() < deadline) {
            const outcome = await post(base, "/connection-result", { key, instanceId }, undefined, controller.signal);
            if (outcome.state === "approved") { result = outcome; break; }
            if (outcome.state === "denied") throw new Error("The local authorization request was denied.");
            await new Promise(resolve => window.setTimeout(resolve, 1500));
          }
          if (!result) throw new Error("Local authorization expired or was cancelled. Try again.");
        } finally {
          if (!result) void post(base, "/connection-cancel", { key, instanceId }).catch(() => {});
        }
      } else {
        result = await post(base, "/pair", { code: code.trim(), projectId, name: project.name, mode }, undefined, controller.signal);
      }
      if (hostRef.current.project()?.id !== projectId) { void post(base, "/disconnect", {}, result.token).catch(() => {}); throw new Error("Project changed during pairing."); }
      if (result.protocol !== 2) {
        void post(base, "/disconnect", {}, result.token).catch(() => {});
        throw new Error("Update Runium Companion to support individual agent permissions.");
      }
      const c: Connection = { base, token: result.token, expires: result.expires, alive: true, agents: new Map() };
      connection.current = c; setExpiresAt(c.expires); setCode(""); setStatus("Connected"); addEvent("Workspace authorized", "Connected");
      const createWorkspace = (agent: Agent) => {
        const workspace: RuniumMcpWorkspace = new RuniumMcpWorkspace({
        architecture: (files, path) => {
          if (!hostRef.current.architecture) throw new Error("Architecture inspection unavailable.");
          return hostRef.current.architecture(files, path);
        },
        project: () => hostRef.current.project(), ensureProject: () => hostRef.current.ensureProject?.() ?? Promise.reject(new Error("Project source is not loaded.")),
        readFile: id => hostRef.current.readFile?.(id) ?? Promise.reject(new Error("Project file is not loaded.")), activeFile: () => hostRef.current.activeFile(),
        replace: (...args) => hostRef.current.replace(...args), checkpoint: () => hostRef.current.checkpoint(),
        checkpoints: () => hostRef.current.checkpoints(), checkpointProject: id => hostRef.current.checkpointProject(id),
        runPreview: stop => hostRef.current.runPreview(stop), consoleOutput: () => hostRef.current.consoleOutput(),
        inspectPreview: selector => hostRef.current.inspectPreview(selector),
        python: (...args) => hostRef.current.python(...args), git: (...args) => hostRef.current.git(...args), diagnostics: () => hostRef.current.diagnostics(), preview: () => hostRef.current.preview(),
      }, projectId, agent.mode!, () => c.alive && connection.current === c && c.agents.get(agent.id) === workspace && Date.now() < c.expires);
        return workspace;
      };
      const poll = async () => {
        if (!c.alive) return;
        try {
          const response = await post(base, "/poll", {}, c.token);
          if (!c.alive) return;
          const currentAgents: Agent[] = Array.isArray(response.agents) ? response.agents : [];
          for (const [id, workspace] of c.agents) {
            if (!currentAgents.some(agent => agent.id === id && agent.mode === workspace.mode)) {
              workspace.close(); c.agents.delete(id);
            }
          }
          for (const agent of currentAgents) if (agent.mode && !c.agents.has(agent.id)) {
            c.agents.set(agent.id, createWorkspace(agent));
          }
          for (const [id, workspace] of c.agents) {
            // Credentials are supplied by the paired companion, never by a
            // model tool argument. Invalid credentials leave collaboration off.
            void workspace.syncCollaboration(response.collaborationCredentials?.[id]).catch(() => {});
          }
          setAgents(currentAgents);
          const refreshPending = () => setPending(currentAgents.flatMap(agent =>
            (c.agents.get(agent.id)?.pending() ?? []).map(proposal => ({ ...proposal, agentId: agent.id, agentName: agent.name }))));
          refreshPending();
          const req = response.request;
          if (req) void (async () => {
            try {
              const workspace = c.agents.get(req.clientId);
              if (!workspace || req.projectId !== projectId || req.mode !== workspace.mode) throw new Error("Session mismatch.");
              const heartbeat = window.setInterval(() => { if (c.alive) void post(base, "/heartbeat", {}, c.token).catch(() => {}); }, 5000);
              let value: unknown;
              try { value = await workspace.invoke(req.tool, req.input, req.id); }
              finally { window.clearInterval(heartbeat); }
              if (c.alive && c.agents.get(req.clientId) === workspace) await post(base, "/result", { id: req.id, result: value }, c.token);
              addEvent((currentAgents.find(a => a.id === req.clientId)?.name ?? "Agent") + " · " + req.tool, "Completed"); refreshPending();
            } catch (reason) {
              if (c.alive) await post(base, "/result", { id: req.id, error: reason instanceof Error ? reason.message : "Operation failed." }, c.token).catch(() => {});
              addEvent((currentAgents.find(a => a.id === req.clientId)?.name ?? "Agent") + " · " + req.tool, "Rejected");
            }
          })();
          if (c.alive) window.setTimeout(() => void poll(), 800);
        } catch (reason) {
          if (c.alive) { disconnect(); setError(reason instanceof Error ? reason.message : "Companion disconnected."); addEvent("Connection", "Lost"); }
        }
      };
      void poll();
    } catch (reason) {
      setStatus("Disconnected");
      setError(controller.signal.aborted ? "Connection cancelled. Generate a fresh code if the previous code was used." : reason instanceof Error ? reason.message : "Could not reach companion. Check browser loopback permission.");
    } finally { if (pairAbort.current === controller) pairAbort.current = null; }
  };
  const validCode = /^[a-f0-9]{64}$/.test(code.trim());
  const validPort = /^\d{4,5}$/.test(port) && +port >= 1024 && +port <= 65535;
  const agentConnected = status === "Connected";
  const manageAgent = async (id: string, action: "grant" | "revoke") => {
    const c = connection.current;
    if (!c) return;
    setError("");
    try {
      await post(c.base, "/" + action, { id, mode: grants[id] ?? "read" }, c.token);
      if (action === "revoke") {
        c.agents.get(id)?.close(); c.agents.delete(id);
        setPending(old => old.filter(p => p.agentId !== id));
        setAgents(old => old.filter(a => a.id !== id));
      } else {
        c.agents.get(id)?.close(); c.agents.delete(id);
        setPending(old => old.filter(p => p.agentId !== id));
        setAgents(old => old.map(a => a.id === id ? { ...a, mode: grants[id] ?? "read" } : a));
      }
      addEvent("Agent access", action === "grant" ? "Granted" : "Revoked");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update agent access."); }
  };
  const chooseKind = (next: ConnectionKind | "home") => {
    if (next === "omniroute") {
      modelConnection.setProvider("omniroute"); setKind("model"); setProviderChosen(true);
    } else { setKind(next); setProviderChosen(false); }
    setAgentStage("choose"); setError("");
  };
  const title = kind === "home" ? "Connect to Runium" : kind === "model"
    ? providerChosen ? "Connect " + modelConnection.providerName : "Connect AI"
    : kind === "local" ? "Local models" : kind === "agent" ? "Connect an agent" : "Connect tools";
  const back = () => {
    if (kind === "model" && providerChosen) setProviderChosen(false);
    else if (kind === "agent" && agentConnected) chooseKind("home");
    else if (kind === "agent" && agentStage === "access") setAgentStage("setup");
    else if (kind === "agent" && agentStage === "setup") setAgentStage("choose");
    else chooseKind("home");
  };
  return <dialog ref={dialog} className="rn-ai-connections" aria-labelledby="rn-ai-title" onCancel={() => setOpen(false)} onClose={() => {
      setOpen(false); chooseKind("home"); pairAbort.current?.abort();
      const previous = trigger.current;
      requestAnimationFrame(() => {
        if (previous?.isConnected) previous.focus();
        else document.querySelector<HTMLButtonElement>('button[aria-label="Project Options"]')?.focus();
      });
    }}>
    <header className="rn-ai-header">
      {kind !== "home" && <button type="button" className="rn-ai-back" aria-label="Back to connections" onClick={back}><ArrowLeft size={18}/></button>}
      <h2 id="rn-ai-title">{kind === "model" && providerChosen && modelConnection.provider === "google" && <GeminiMark />}{title}</h2>
      <button type="button" className="rn-ai-close" aria-label="Close AI Connections" onClick={() => setOpen(false)}><X size={18}/></button>
    </header>
    <div className={"rn-ai-panel" + (kind === "home" ? " rn-ai-home-panel" : "")}>
      {kind === "home" && <>
        {(agentConnected || modelConnection.configuredModels.length > 0 || modelConnection.local.active || connectedTools.length > 0) && <section className="rn-connect-existing">
          <h3>Existing connections</h3>
          {modelConnection.configuredModels.length > 0 && <button type="button" className="rn-connect-row" onClick={() => chooseKind("model")}><span><strong>Hosted models</strong><small>Choose a connected model</small></span></button>}
          {modelConnection.local.active && <button type="button" className="rn-connect-row" onClick={() => chooseKind("local")}><span><strong>{modelConnection.local.model}</strong><small>Local model</small></span></button>}
          {agentConnected && <button type="button" className="rn-connect-row" onClick={() => chooseKind("agent")}><span><strong>Workspace paired</strong><small>{project.name} · Manage agent access</small></span></button>}
          {connectedTools.map(tool => <button type="button" key={tool.id} className="rn-connect-row" onClick={() => chooseKind("tools")}><span><strong>{tool.name}</strong><small>{tool.tools.length} tools · Manage connection</small></span></button>)}
        </section>}
        <section className="rn-connect-available" aria-label="Available connections">
          <h3>Add a connection</h3>
          <ConnectionCategories onSelect={chooseKind} omniRouteAvailable={omniRouteAvailable}/>
        </section></>}
      {kind === "model" && (providerChosen
        ? <ProviderPanel freeAiAvailable={freeAiAvailable} connection={modelConnection} onDone={() => setOpen(false)}/>
        : <ProviderPicker freeAiAvailable={freeAiAvailable} connection={modelConnection} onSelect={id => { modelConnection.setProvider(id); setProviderChosen(true); }}
          onUse={(id, model) => { modelConnection.selectConfiguredModel(id, model); setOpen(false); }}/>)}
      {kind === "local" && <>
        <LocalAiConnections {...modelConnection.local} footerTarget={footerTarget} onDone={() => setOpen(false)}/>
      </>}
      {kind === "tools" && <McpToolPanel projectId={project.id}/>}
      {kind === "agent" && (agentConnected ? <>

            <div className="rn-ai-status" role="status"><span className="is-connected"/><div><strong>Workspace paired</strong>
              <small>{project.name} · {permissionLabels[mode]}</small></div></div>
            {discovery && !discovery.capabilities.includes("agent-collaboration") && <p>Update Runium Companion to use persistent agent collaboration.</p>}
            <section aria-label="Agent connections" className="rn-ai-agent-list">
              <h3>Agent connections</h3>
              {agents.length === 0 && <p>Start a tool in your external client to request access.</p>}
              {agents.map(agent => <article key={agent.id} className="rn-ai-agent-card">
                <strong className="rn-ai-agent-name">
                  {/antigravity/i.test(agent.name) ? <AiBrandMark brand="antigravity"/> : /cursor/i.test(agent.name) ? <AiBrandMark brand="cursor"/> : /codex/i.test(agent.name) ? <AiBrandMark brand="codex"/> :
                    /claude/i.test(agent.name) ? <span aria-hidden="true" className="rn-ai-brand-mark is-claude"/> : <Plug size={16} aria-hidden="true"/>}
                  {agent.name} · {agent.id.slice(0, 8)}</strong>
                <p>{agent.mode ? permissionLabels[agent.mode] + " · " + project.name : "Awaiting your permission"}</p>
                {agent.mode && <label className="rn-ai-label"><input type="checkbox"
                  checked={connection.current?.agents.get(agent.id)?.isCodeModeEnabled() ?? false}
                  onChange={event => {
                    connection.current?.agents.get(agent.id)?.setCodeModeEnabled(event.target.checked);
                    setAgents(old => [...old]);
                  }}/> Enable experimental read-only Code Mode</label>}
                {connection.current?.agents.get(agent.id)?.codeModeHistory().map((run, index) => <details key={run.time + ":" + index}>
                  <summary>Code Mode · {run.status} · {new Date(run.time).toLocaleTimeString()}</summary>
                  <pre>{run.code}</pre><p>{run.calls.join(" · ") || "No tool calls recorded."}</p>
                </details>)}
                {pending.filter(p => p.agentId === agent.id && !p.approved).length > 0 && <small>Changes awaiting approval</small>}
                {agent.lastActivity > 0 && <small>Last request {new Date(agent.lastActivity).toLocaleTimeString()}</small>}
                <label className="rn-ai-label">Permission for {agent.name}
                    <RuniumSelect value={grants[agent.id] ?? agent.mode ?? "read"} onChange={event => setGrants(old => ({ ...old, [agent.id]: event.target.value as ConnectionMode }))}>
                      {modes.filter(item => modes.indexOf(item) <= modes.indexOf(mode)).map(item => <option key={item} value={item}>{permissionLabels[item]}</option>)}
                    </RuniumSelect>
                </label>
                <button type="button" className="rn-ai-secondary" disabled={!!agent.mode && (!grants[agent.id] || grants[agent.id] === agent.mode)} onClick={() => void manageAgent(agent.id, "grant")}>{agent.mode ? "Update permission" : "Authorize agent"}</button>
                <button type="button" className="rn-ai-secondary" onClick={() => void manageAgent(agent.id, "revoke")}>{agent.mode ? "Revoke access" : "Deny request"}</button>
              </article>)}
              <small>Client names are supplied by the client. Check the connection before granting access. Each connection has its own grant.</small>
            </section>
            {pending.filter(p => !p.approved).map(p => <div key={p.id} className="rn-ai-proposal"><strong>Approve changes · {p.agentName}</strong><p>{p.paths.join(", ")}</p>{p.changes.map(change => <details key={change.path}><summary>Proposed content · {change.path}</summary><p>Current</p><pre>{change.before || "(new file)"}</pre><p>Proposed</p><pre>{change.content}</pre></details>)}<button type="button" onClick={() => { connection.current?.agents.get(p.agentId)?.approve(p.id); setPending(old => old.filter(item => item.id !== p.id)); addEvent("Proposal", "Approved"); }}>Approve proposal</button></div>)}
            <details><summary>Granted capabilities</summary><WorkspaceAccess projectName={project.name} mode={mode} onChange={setMode} locked/>
              <p>This is the maximum permission an individual agent may receive. Changing a grant cancels that agent’s pending operations.</p>
            </details>
            <button type="button" className="rn-ai-secondary" onClick={() => { disconnect(); addEvent("Connection", "Disconnected"); }}>Disconnect</button>
            {events.length > 0 && <details><summary>Recent activity</summary><ul>{events.map((e, i) => <li key={i}>{new Date(e.time).toLocaleTimeString()} · {e.name} · {e.outcome}</li>)}</ul></details>}
      </> : agentStage === "choose" ? <>
        <AgentSelector value={agent} onChange={value => { setAgent(value); setAgentStage("setup"); try { localStorage.setItem(agentPreference, value); } catch { /* optional */ } }}/>
        <p className="rn-ai-project"><Folder size={16}/> <strong>{project.name}</strong> · Selected workspace</p>
      </> : agentStage === "setup" ? <>
        <div className="rn-ai-status" role="status"><span className={discoveryState === "found" ? "is-connected" : ""}/><div>
          <strong>{discoveryState === "checking" ? "Checking companion…" : discoveryState === "found" ? "Companion available" : "Companion not detected"}</strong>
          <small>{agent} · {project.name}</small></div></div>
        {discoveryState !== "found" && <SetupGuide agent={agent}/>}
        {discoveryState !== "found" && <button type="button" className="rn-ai-primary" onClick={() => void detect(port)}>Check companion</button>}
        {discoveryState === "found" && <details><summary>Configure {agent}</summary><SetupGuide agent={agent}/></details>}
        <details><summary>Use a pairing code instead</summary>
          <label className="rn-ai-label">Pairing code<input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value.trim())} placeholder="Paste one-time code"/></label>
          <small>Generate a code with runium-mcp pair. Codes expire after 10 minutes.</small>
        </details>
        {(discoveryState === "found" || validCode) && <button type="button" className="rn-ai-primary" onClick={() => setAgentStage("access")}>Review workspace access</button>}
        <details><summary>Connection settings</summary><label className="rn-ai-label">Loopback port
          <input value={port} inputMode="numeric" onChange={e => { setPort(e.target.value); setDiscovery(null); setDiscoveryState("idle"); }}/></label>
          <button type="button" className="rn-ai-secondary" onClick={() => void detect(port)}>Check port</button>
        </details>
      </> : <>
        <WorkspaceAccess projectName={project.name} mode={mode} onChange={setMode} locked={status === "Connecting"}/>
        <button type="button" className="rn-ai-primary" disabled={status !== "Connecting" && !validPort} onClick={() =>
          status === "Connecting" ? pairAbort.current?.abort() : void pair(discovery?.protocolVersion === 2 && discovery.capabilities.includes("terminal-approval") && !validCode)}>
          {status === "Connecting" ? "Cancel connection" : "Authorize workspace"}</button>
      </> )}
      {error && <p className="rn-ai-error" role="alert"><CircleAlert size={15}/>{error}</p>}
    </div>
    {kind === "local" && <footer className="rn-ai-footer"><div ref={setFooterTarget} className="rn-ai-footer-action"/></footer>}
  </dialog>;
}
