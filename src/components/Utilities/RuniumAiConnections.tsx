"use client";

import React, { useEffect, useRef, useState } from "react";
import { Cable, Check, CircleAlert, Plug, X } from "lucide-react";
import { AgentSelector, MethodSelector, ProviderPanel, SetupGuide, WorkspaceAccess, permissionLabels, type AgentChoice, type ConnectionKind } from "./AiConnectionPanels";
import { LocalAiConnections } from "./LocalAiConnections";
import type { VibeConnections } from "./useVibeConnections";
import "./aiConnections.css";
import { type ConnectionMode } from "../../../mcp/registry.mjs";
import { RuniumMcpWorkspace, type McpWorkspaceHost } from "../../runtime/runiumMcpWorkspace";
import type { SandboxProject } from "./codePlaygroundHelpers";

type Pending = ReturnType<RuniumMcpWorkspace["pending"]>;
type EventItem = { time: number; name: string; outcome: string };
const methodPreference = "runium:ai-connection-method:v1";
const agentPreference = "runium:ai-connection-agent:v1";
function preferredMethod(): ConnectionKind {
  try {
    const saved = localStorage.getItem(methodPreference);
    if (saved === "local" || saved === "model" || saved === "agent") return saved;
  } catch { /* Preferences are optional. */ }
  return "agent";
}
function preferredAgent(): AgentChoice {
  try {
    const saved = localStorage.getItem(agentPreference);
    if (saved === "Codex" || saved === "Claude Code" || saved === "Other MCP") return saved;
  } catch { /* Preferences are optional. */ }
  return "Codex";
}

export function RuniumAiConnections({ project, host, modelConnection, onAgentStatus }: { project: SandboxProject; host: McpWorkspaceHost; modelConnection: VibeConnections; onAgentStatus(value: string): void }) {
  const hostRef = useRef(host); hostRef.current = host;
  const connection = useRef<{ base: string; token: string; workspace: RuniumMcpWorkspace; alive: boolean; expires: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ConnectionKind>(preferredMethod);
  const [footerTarget, setFooterTarget] = useState<HTMLElement | null>(null);
  const [agent, setAgent] = useState<AgentChoice>(preferredAgent);
  const [port, setPort] = useState("43127");
  const [expiresAt, setExpiresAt] = useState(0);
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<ConnectionMode>("read");
  const [status, setStatus] = useState("Disconnected");
  const [error, setError] = useState("");
  const [clientName, setClientName] = useState("");
  const [connectedAt, setConnectedAt] = useState(0);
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
      throw new Error(result.error || "Connection failed. Check the companion and retry.");
    }
    return result;
  };
  const disconnect = () => {
    const c = connection.current;
    if (c) { c.alive = false; c.workspace.close(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    setStatus("Disconnected"); setExpiresAt(0); setPending([]); setClientName(""); setConnectedAt(0);
  };
  useEffect(() => {
    const show = (event: Event) => { trigger.current = document.activeElement as HTMLElement; setKind((event as CustomEvent<ConnectionKind>).detail ?? preferredMethod()); setError(""); setOpen(true); };
    window.addEventListener("runium-open-ai-connections", show);
    return () => window.removeEventListener("runium-open-ai-connections", show);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  useEffect(() => {
    setStatus("Disconnected"); setExpiresAt(0); setPending([]); setClientName(""); setConnectedAt(0); setCode(""); setError(""); setEvents([]); setMode("read");
    return () => {
      const c = connection.current;
      if (c) { c.alive = false; c.workspace.close(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    };
  }, [project.id]);
  useEffect(() => {
    const identity = /codex/i.test(clientName) ? "Codex" : /claude/i.test(clientName) ? "Claude Code" : "External agent";
    onAgentStatus(status === "Connected" ? clientName ? "Workspace paired · " + identity : "Workspace paired" : "");
  }, [status, clientName, onAgentStatus]);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(() => {
      const c = connection.current;
      if (c && Date.now() >= c.expires) {
        c.alive = false; c.workspace.close(); connection.current = null;
        setStatus("Expired"); setPending([]); setClientName(""); setConnectedAt(0);
        setError("The connection expired. Generate a new pairing code and reconnect.");
      }
    }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [expiresAt]);
  const pair = async () => {
    setError("");
    if (!/^\d{4,5}$/.test(port) || +port > 65535 || +port < 1024 || !/^[a-f0-9]{64}$/.test(code.trim())) { setError("Enter a valid port and the 64-character pairing code."); return; }
    const projectId = project.id;
    const base = "http://127.0.0.1:" + port;
    setStatus("Connecting");
    const controller = new AbortController();
    pairAbort.current = controller;
    try {
      const result = await post(base, "/pair", { code: code.trim(), projectId, name: project.name, mode }, undefined, controller.signal);
      if (hostRef.current.project()?.id !== projectId) { void post(base, "/disconnect", {}, result.token).catch(() => {}); throw new Error("Project changed during pairing."); }
      const c = { base, token: result.token as string, expires: result.expires as number, alive: true, workspace: null as unknown as RuniumMcpWorkspace };
      c.workspace = new RuniumMcpWorkspace({
        project: () => hostRef.current.project(), activeFile: () => hostRef.current.activeFile(),
        replace: (...args) => hostRef.current.replace(...args), checkpoint: () => hostRef.current.checkpoint(),
        checkpoints: () => hostRef.current.checkpoints(), checkpointProject: id => hostRef.current.checkpointProject(id),
        runPreview: stop => hostRef.current.runPreview(stop), consoleOutput: () => hostRef.current.consoleOutput(),
        inspectPreview: selector => hostRef.current.inspectPreview(selector),
        python: (...args) => hostRef.current.python(...args), git: (...args) => hostRef.current.git(...args), diagnostics: () => hostRef.current.diagnostics(), preview: () => hostRef.current.preview(),
      }, projectId, mode, () => c.alive && connection.current === c && Date.now() < c.expires);
      connection.current = c; setExpiresAt(c.expires); setCode(""); setStatus("Connected"); addEvent("Workspace authorized", "Connected");
      const poll = async () => {
        if (!c.alive) return;
        try {
          const response = await post(base, "/poll", {}, c.token);
          if (!c.alive) return;
          if (response.client) setClientName(String(response.client));
          if (response.connectedAt) setConnectedAt(Number(response.connectedAt));
          const req = response.request;
          if (req) void (async () => {
            try {
              if (req.projectId !== projectId || req.mode !== mode) throw new Error("Session mismatch.");
              const heartbeat = window.setInterval(() => { if (c.alive) void post(base, "/heartbeat", {}, c.token).catch(() => {}); }, 5000);
              let value: unknown;
              try { value = await c.workspace.invoke(req.tool, req.input, req.id); }
              finally { window.clearInterval(heartbeat); }
              if (c.alive) await post(base, "/result", { id: req.id, result: value }, c.token);
              addEvent(req.tool, "Completed"); setPending(c.workspace.pending());
            } catch (reason) {
              if (c.alive) await post(base, "/result", { id: req.id, error: reason instanceof Error ? reason.message : "Operation failed." }, c.token).catch(() => {});
              addEvent(req.tool, "Rejected");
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
  const agentIdentity = /codex/i.test(clientName) ? "Codex" : /claude/i.test(clientName) ? "Claude Code" : "External agent";
  return <><dialog ref={dialog} className="rn-ai-connections" aria-labelledby="rn-ai-title" onCancel={() => setOpen(false)} onClose={() => {
      setOpen(false);
      pairAbort.current?.abort();
      const previous = trigger.current;
      requestAnimationFrame(() => {
        if (previous?.isConnected) previous.focus();
        else document.querySelector<HTMLButtonElement>('button[aria-label="Project Options"]')?.focus();
      });
    }}>
      <header className="rn-ai-header"><div className="rn-ai-title-icon"><Cable size={19}/></div>
        <div><h2 id="rn-ai-title">AI Connections</h2><p>Choose how you connect to AI.</p></div>
        <button type="button" className="rn-ai-close" aria-label="Close AI Connections" onClick={() => setOpen(false)}><X size={18}/></button>
      </header>
      <MethodSelector value={kind} onChange={value => {
        setKind(value); setError("");
        try { localStorage.setItem(methodPreference, value); } catch { /* Optional preference. */ }
      }}/>
      <div id="rn-ai-panel" role="tabpanel" aria-labelledby={"rn-ai-tab-" + kind} className="rn-ai-panel">
        <div hidden={kind !== "local"}><LocalAiConnections {...modelConnection.local} footerTarget={kind === "local" ? footerTarget : null} onDone={() => setOpen(false)}/></div>
        {kind === "model" ? <ProviderPanel connection={modelConnection}/> : kind === "agent" ? <>
          {agentConnected ? <>
            <div className="rn-ai-status" role="status"><span className="is-connected"/><div><strong>Workspace paired</strong>
              <small>{project.name} · {permissionLabels[mode]}</small></div></div>
            <p>{clientName ? "Client reported: " + agentIdentity + ". Use your external client for conversations." : "Waiting for your external client to use a workspace tool."}</p>
            {connectedAt > 0 && <p>Connected at {new Date(connectedAt).toLocaleTimeString()}</p>}
            {pending.filter(p => !p.approved).map(p => <div key={p.id} className="rn-ai-proposal"><strong>Approve changes</strong><p>{p.paths.join(", ")}</p>{p.changes.map(change => <details key={change.path}><summary>Proposed content · {change.path}</summary><p>Current</p><pre>{change.before || "(new file)"}</pre><p>Proposed</p><pre>{change.content}</pre></details>)}<button type="button" onClick={() => { connection.current?.workspace.approve(p.id); setPending(connection.current?.workspace.pending() ?? []); addEvent("Proposal", "Approved"); }}>Approve proposal</button></div>)}
            <details><summary>Granted capabilities</summary><WorkspaceAccess projectName={project.name} mode={mode} onChange={setMode} locked/>
              <p>Changing permissions requires a new pairing code and authorization.</p>
            </details>
            <button type="button" className="rn-ai-secondary" onClick={() => { disconnect(); addEvent("Connection", "Disconnected"); }}>Disconnect</button>
            {events.length > 0 && <details><summary>Recent activity</summary><ul>{events.map((e, i) => <li key={i}>{new Date(e.time).toLocaleTimeString()} · {e.name} · {e.outcome}</li>)}</ul></details>}
          </> : <>
            <p>Connect a coding agent to this project. Conversations stay in your external client.</p>
            <AgentSelector value={agent} onChange={value => {
              setAgent(value);
              try { localStorage.setItem(agentPreference, value); } catch { /* Optional preference. */ }
            }}/>
            <div className="rn-ai-status" role="status"><span className={status === "Connecting" ? "is-connecting" : ""}/><div>
              <strong>{status === "Connecting" ? "Connecting" : status === "Expired" ? "Connection expired" : "Local companion"}</strong>
              <small>{status === "Connecting" ? "Authorizing workspace" : "Disconnected · Set up or pair to continue"}</small></div></div>
            <SetupGuide agent={agent}/>
            <label className="rn-ai-label">Pairing code
              <input type="password" autoComplete="off" spellCheck={false} aria-invalid={!!code && !validCode} value={code} onChange={e => setCode(e.target.value)}
                placeholder="Paste the code from runium-mcp pair" aria-describedby="rn-ai-code-help"/>
            </label>
            <small id="rn-ai-code-help">{code && !validCode ? "Paste the complete 64 character code from runium-mcp pair." : "Codes expire after 10 minutes and can be used once."}</small>
            <WorkspaceAccess projectName={project.name} mode={mode} onChange={setMode} locked={status === "Connecting"}/>
            <details><summary>Advanced settings</summary><label className="rn-ai-label">Loopback port
              <input value={port} onChange={e => setPort(e.target.value)} inputMode="numeric"/>
            </label><small>Change only if the companion uses a different port.</small></details>
          </>}
          {error && <p className="rn-ai-error" role="alert"><CircleAlert size={15}/>{error}</p>}
        </> : null}
      </div>
      <footer className="rn-ai-footer">
        <button type="button" className="rn-ai-cancel" onClick={() => setOpen(false)}>Cancel</button>
        <div ref={setFooterTarget} className="rn-ai-footer-action">
        {kind === "local" ? null :
          kind === "model" ? <button type="button" className="rn-ai-primary" disabled={modelConnection.connectionBusy || (!modelConnection.connected && !modelConnection.apiKey.trim())}
          onClick={() => { if (modelConnection.connected) { modelConnection.useApi(); setOpen(false); } else void modelConnection.loadProviderModels(); }}>
          {modelConnection.connectionBusy ? "Connecting…" : modelConnection.connected ? <><Check size={16}/> Use provider</> : "Connect provider"}</button> :
          agentConnected ? <button type="button" className="rn-ai-primary" onClick={() => setOpen(false)}>Done</button> :
          <button type="button" className="rn-ai-primary" disabled={status !== "Connecting" && (!validCode || !validPort)} onClick={() => status === "Connecting" ? pairAbort.current?.abort() : void pair()}>
            {status === "Connecting" ? "Cancel connection" : <><Plug size={16}/> Authorize workspace</>}</button>}
        </div>
      </footer>
    </dialog>
  </>;
}
