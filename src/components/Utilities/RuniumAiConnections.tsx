"use client";

import React, { useEffect, useRef, useState } from "react";
import { Cable, X } from "lucide-react";
import { modes, type ConnectionMode } from "../../../mcp/registry.mjs";
import { RuniumMcpWorkspace, type McpWorkspaceHost } from "../../runtime/runiumMcpWorkspace";
import type { SandboxProject } from "./codePlaygroundHelpers";

const labels: Record<ConnectionMode, string> = { read: "Read only", review: "Review changes", edit: "Workspace editing", development: "Development session" };
type Pending = ReturnType<RuniumMcpWorkspace["pending"]>;
type EventItem = { time: number; name: string; outcome: string };

export function RuniumAiConnections({ project, host, onModel }: { project: SandboxProject; host: McpWorkspaceHost; onModel(): void }) {
  const hostRef = useRef(host); hostRef.current = host;
  const connection = useRef<{ base: string; token: string; workspace: RuniumMcpWorkspace; alive: boolean; expires: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"model" | "agent">("agent");
  const [port, setPort] = useState("43127");
  const [setupMethod, setSetupMethod] = useState<"package" | "source">("package");
  const [packagePath, setPackagePath] = useState("/absolute/path/to/runium-local-mcp-0.1.0.tgz");
  const [scriptPath, setScriptPath] = useState("/absolute/path/to/Runium/mcp/companion.mjs");
  const [copyStatus, setCopyStatus] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<ConnectionMode>("read");
  const [status, setStatus] = useState("Disconnected");
  const [error, setError] = useState("");
  const [clientName, setClientName] = useState("");
  const [connectedAt, setConnectedAt] = useState(0);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [pending, setPending] = useState<Pending>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const addEvent = (name: string, outcome: string) => setEvents(old => [{ time: Date.now(), name, outcome }, ...old].slice(0, 30));
  const post = async (base: string, endpoint: string, data: unknown, token?: string) => {
    let response: Response;
    try {
      response = await fetch(base + endpoint, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(data), signal: AbortSignal.timeout(10000), cache: "no-store" });
    } catch (reason) {
      if (reason instanceof TypeError) throw new Error("Cannot reach the local companion. Check its port and allow this site to access the local network in browser site settings.");
      throw reason;
    }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Connection failed.");
    return result;
  };
  const disconnect = () => {
    const c = connection.current;
    if (c) { c.alive = false; c.workspace.close(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    setStatus("Disconnected"); setPending([]); setClientName(""); setConnectedAt(0);
  };
  useEffect(() => {
    const show = () => { trigger.current = document.activeElement as HTMLElement; setKind("agent"); setError(""); setOpen(true); };
    window.addEventListener("runium-open-ai-connections", show);
    return () => window.removeEventListener("runium-open-ai-connections", show);
  }, []);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) { dialog.current.close(); trigger.current?.focus(); }
  }, [open]);
  useEffect(() => {
    setStatus("Disconnected"); setPending([]); setClientName(""); setConnectedAt(0); setCode(""); setError(""); setEvents([]);
    return () => {
      const c = connection.current;
      if (c) { c.alive = false; c.workspace.close(); connection.current = null; void post(c.base, "/disconnect", {}, c.token).catch(() => {}); }
    };
  }, [project.id]);
  const quotedPath = "'" + scriptPath.replace(/'/g, "'\\''") + "'";
  const quotedPackage = "'" + packagePath.replace(/'/g, "'\\''") + "'";
  const setupCommands = setupMethod === "package" ? [
    ["Install local artifact", "npm install --global " + quotedPackage],
    ["Verify installation", "runium-mcp doctor"],
    ["Start companion", "runium-mcp serve"],
    ["Generate pairing code", "runium-mcp pair"],
    ["Configure Codex", "codex mcp add runium -- runium-mcp stdio"],
    ["Configure Claude Code", "claude mcp add --transport stdio runium -- runium-mcp stdio"],
  ] : [
    ["Start companion", "node " + quotedPath + " serve"],
    ["Generate pairing code", "node " + quotedPath + " pair"],
    ["Configure Codex", "codex mcp add runium -- node " + quotedPath + " stdio"],
    ["Configure Claude Code", "claude mcp add --transport stdio runium -- node " + quotedPath + " stdio"],
  ];
  const copyCommand = async (command: string) => {
    try { await navigator.clipboard.writeText(command); setCopyStatus("Command copied."); }
    catch { setCopyStatus("Select and copy the command below."); }
  };
  const pair = async () => {
    setError("");
    if (!/^\d{4,5}$/.test(port) || +port > 65535 || +port < 1024 || !/^[a-f0-9]{64}$/.test(code.trim())) { setError("Enter a valid port and the 64-character pairing code."); return; }
    const projectId = project.id;
    const base = "http://127.0.0.1:" + port;
    setStatus("Connecting");
    try {
      const result = await post(base, "/pair", { code: code.trim(), projectId, name: project.name, mode });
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
      connection.current = c; setCode(""); setStatus("Connected"); addEvent("Workspace authorized", "Connected");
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
      setStatus("Disconnected"); setError(reason instanceof Error ? reason.message : "Could not reach companion. Check browser loopback permission.");
    }
  };
  return <>{status === "Connected" && <button type="button" className="rn-ai-indicator" onClick={() => { setKind("agent"); setOpen(true); }}>AI agent connected</button>}<dialog ref={dialog} className="rn-ai-connections" aria-labelledby="rn-ai-title" onCancel={() => setOpen(false)} onClose={() => setOpen(false)}>
    <header><h2 id="rn-ai-title"><Cable size={18}/> AI Connections</h2><button type="button" aria-label="Close AI Connections" onClick={() => setOpen(false)}><X size={16}/></button></header>
    <fieldset><legend>Connection type</legend>
      <label><input type="radio" name="connection-type" checked={kind === "model"} onChange={() => setKind("model")}/> Connect a model</label>
      <label><input type="radio" name="connection-type" checked={kind === "agent"} onChange={() => setKind("agent")}/> Connect an external agent</label>
    </fieldset>
    {kind === "model" ? <section><p>Use a provider API key in Vibe Code for model conversations.</p><button type="button" onClick={() => { setOpen(false); onModel(); }}>Open Vibe Code</button></section> :
      <section>
        <p>Connect Codex, Claude Code, or another MCP client to <strong>{project.name}</strong>.</p>
        <p role="status">{status}</p>
        {status === "Connected" ? <>
          <p>Granted access · {labels[mode]}</p><p>Client · {clientName || "Waiting for client"}</p>{connectedAt > 0 && <p>Connected since {new Date(connectedAt).toLocaleTimeString()}</p>}
          {pending.filter(p => !p.approved).map(p => <div key={p.id} className="rn-ai-proposal"><strong>Approve changes</strong><p>{p.paths.join(", ")}</p>{p.changes.map(change => <details key={change.path}><summary>Proposed content · {change.path}</summary><p>Current</p><pre>{change.before || "(new file)"}</pre><p>Proposed</p><pre>{change.content}</pre></details>)}<button type="button" onClick={() => { connection.current?.workspace.approve(p.id); setPending(connection.current?.workspace.pending() ?? []); addEvent("Proposal", "Approved"); }}>Approve proposal</button></div>)}
          <button type="button" onClick={() => { disconnect(); addEvent("Connection", "Disconnected"); }}>Disconnect</button>
        </> : <>
          <p>Start the companion, then run the pair command in a second terminal. Allow local network access if your browser asks.</p>
          <details><summary>Set up an MCP client</summary>
            <fieldset><legend>Installation method</legend>
              <label><input type="radio" checked={setupMethod === "package"} onChange={() => setSetupMethod("package")}/> Local package</label>
              <label><input type="radio" checked={setupMethod === "source"} onChange={() => setSetupMethod("source")}/> Repository checkout</label>
            </fieldset>
            {setupMethod === "package" ? <><p>Build the private artifact from the repository with <code>node mcp/package/build.mjs</code> and <code>npm pack ./mcp/package/artifact</code>. Requires Node 24 or later.</p><label>Absolute package path<input value={packagePath} onChange={e => setPackagePath(e.target.value)}/></label></> :
              <label>Absolute companion script path<input value={scriptPath} onChange={e => setScriptPath(e.target.value)}/></label>}
            <p>Client configuration commands change your local agent configuration only when you run them.</p>
            {setupCommands.map(([label, command]) => <div key={label}><p>{label}</p><pre>{command}</pre><button type="button" onClick={() => void copyCommand(command)}>Copy command</button></div>)}
            <p role="status">{copyStatus}</p>
          </details>
          <label>Loopback port<input value={port} onChange={e => setPort(e.target.value)} inputMode="numeric"/></label>
          <label>Pairing code<input type="password" autoComplete="off" value={code} onChange={e => setCode(e.target.value)} /></label>
          <label>Project permissions<select value={mode} onChange={e => setMode(e.target.value as ConnectionMode)}>{modes.map(m => <option key={m} value={m}>{labels[m]}</option>)}</select></label>
          <p>{mode === "read" ? "Inspect safe source files and project status." : mode === "review" ? "Inspect and propose edits. Approve each proposal here before applying." : mode === "edit" ? "Allow the agent to apply revision-checked source changes." : "Allow source changes, browser builds and tests, which may load project dependencies."}</p>
          <button type="button" disabled={status === "Connecting"} onClick={() => void pair()}>Authorize project connection</button>
        </>}
        {events.length > 0 && <details><summary>Recent activity</summary><ul>{events.map((e, i) => <li key={i}>{new Date(e.time).toLocaleTimeString()} · {e.name} · {e.outcome}</li>)}</ul></details>}
      </section>}
    {error && <p role="alert">{error}</p>}
  </dialog></>;
}
