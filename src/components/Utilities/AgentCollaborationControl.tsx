import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Users, X } from "lucide-react";
import { AGENT_CONNECTION_TTL_MS, AGENT_PERMISSIONS, agentCollaboration, agentPresence } from "../../runtime/agentCollaboration";
import { loadLocalProfile } from "../../runtime/localProfile";
import "./agentCollaboration.css";

type Snapshot = Awaited<ReturnType<typeof agentCollaboration.load>>;
type Permission = (typeof AGENT_PERMISSIONS)[number];
const permissionLabels: Record<Permission, string> = {
  "conversations:read": "Read shared conversations",
  "conversations:write": "Publish conversation responses",
  "prompts:read": "Search shared user prompts",
  "responses:read": "Read shared agent responses",
  "instructions:read": "Retrieve instructions",
  "instructions:ack": "Acknowledge instructions",
  "activity:write": "Report activity",
  "tasks:read": "Read assignments",
};

/** Project scoped participant and conversation control. The dialog is shared by
 * the project header and Vibe Code so both surfaces use the same records. */
export function AgentCollaborationControl({ projectId, label = "Agents", sharedAgentIds, onShareChange }: {
  projectId: string;
  label?: string;
  sharedAgentIds?: string[];
  onShareChange?: (agentIds: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [selected, setSelected] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [instruction, setInstruction] = useState("");
  const [credential, setCredential] = useState("");
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [editingPermissions, setEditingPermissions] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [instructionLimit, setInstructionLimit] = useState(50);
  const [activityLimit, setActivityLimit] = useState(20);
  const [, setPresenceTime] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setSnapshot(null);
    setSelected("");
    setInstruction("");
    setCredential("");
    setNotice("");
    setAdding(false);
    setEditingPermissions(false);
    setPermissions([]);
    setOpen(false);
  }, [projectId]);

  useEffect(() => {
    if (!open) return;
    let live = true;
    let sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void agentCollaboration.load(projectId).then(value => {
        if (!live || request !== sequence) return;
        setSnapshot(value);
        setSelected(current => value.agents.some(agent => agent.id === current) ? current : value.agents[0]?.id ?? "");
      }).catch(() => { if (live) setNotice("Could not load agent collaboration records."); });
    };
    refresh();
    const unsubscribe = agentCollaboration.subscribe(projectId, refresh);
    return () => { live = false; unsubscribe(); };
  }, [open, projectId]);

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    return () => { element?.close(); trigger.current?.focus(); };
  }, [open]);
  useEffect(() => {
    if (!open || !snapshot) return;
    const now = Date.now();
    const nextExpiry = snapshot.connections.filter(connection => !connection.disconnectedAt)
      .map(connection => connection.lastSeenAt + AGENT_CONNECTION_TTL_MS)
      .filter(expiry => expiry > now).sort((a, b) => a - b)[0];
    if (!nextExpiry) return;
    const timer = window.setTimeout(() => setPresenceTime(Date.now()), nextExpiry - now + 1);
    return () => window.clearTimeout(timer);
  });

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setNotice("");
    try { await action(); } catch (error) {
      setNotice(error instanceof Error ? error.message : "The change could not be saved.");
    } finally { setBusy(false); }
  };
  const close = () => { setOpen(false); setCredential(""); setNotice(""); };
  const agent = snapshot?.agents.find(item => item.id === selected);
  const grant = snapshot?.grants.find(item => item.agentId === selected && !item.revokedAt);
  const records = useMemo(() => {
    const instructions = snapshot?.instructions.filter(item => item.agentId === selected) ?? [];
    const activity = snapshot?.activity.filter(item => item.agentId === selected) ?? [];
    const responses = new Map(activity.filter(item => item.kind === "response" && item.instructionId)
      .map(item => [item.instructionId!, item]));
    const otherActivity = activity.filter(item => !(item.kind === "response" && item.instructionId && responses.has(item.instructionId)));
    return { instructions, responses, otherActivity };
  }, [snapshot, selected]);
  const togglePermission = (permission: Permission) => setPermissions(current =>
    current.includes(permission) ? current.filter(item => item !== permission) : [...current, permission]);
  const permissionFields = <fieldset className="rn-agent-permission-fields">
    <legend>Project permissions</legend>
    {AGENT_PERMISSIONS.map(permission => <label key={permission}>
      <input type="checkbox" checked={permissions.includes(permission)} onChange={() => togglePermission(permission)}/>
      {permissionLabels[permission]}
    </label>)}
  </fieldset>;

  return <>
    <button ref={trigger} className="rn-agent-control-trigger" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Users size={15} aria-hidden="true"/><span>{label}</span>
    </button>
    {open && createPortal(<dialog ref={dialog} className="rn-agent-dialog" aria-labelledby="rn-agent-dialog-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <header className="rn-agent-dialog-header">
        <div><h2 id="rn-agent-dialog-title">Project agents</h2><p>Participants, instructions and recorded work</p></div>
        <button type="button" aria-label="Close project agents" onClick={close}><X size={18}/></button>
      </header>
      <div className="rn-agent-dialog-body">
        {!snapshot && <p role="status">Loading agents…</p>}
        {snapshot && !snapshot.agents.length && <p>No agents are associated with this project yet.</p>}
        {snapshot && snapshot.agents.length > 0 && <nav className="rn-agent-list" aria-label="Project agents">
          {snapshot.agents.map(item => <button type="button" key={item.id} aria-pressed={selected === item.id}
            onClick={() => { setSelected(item.id); setInstruction(""); setCredential(""); setNotice(""); setAdding(false); setEditingPermissions(false); setInstructionLimit(50); setActivityLimit(20); }}>
            <span>{item.displayName}</span><small>{
              snapshot.grants.find(grant => grant.agentId === item.id)?.revokedAt ? "Access revoked" :
                agentPresence(snapshot, item.id) === "waiting" ? "Waiting for review · reported" :
                  agentPresence(snapshot, item.id) === "blocked" ? "Blocked · reported" : agentPresence(snapshot, item.id)
            }</small>
          </button>)}
        </nav>}
        {agent && <section className="rn-agent-detail" aria-label={agent.displayName + " conversation"}>
          <h3>{agent.displayName}</h3>
          <p>External agent conversation</p>
          <div className="rn-agent-instructions">
            {records.instructions.length > instructionLimit && <button type="button" onClick={() => setInstructionLimit(limit => limit + 50)}>Show earlier instructions</button>}
            {records.instructions.slice(-instructionLimit).map(item => <article key={item.id}>
              <header><strong>Owner instruction</strong><small>{item.state}</small></header>
              <p>{item.text}</p>
              <small>{new Date(item.createdAt).toLocaleString()}</small>
              {records.responses.has(item.id) && <div className="rn-agent-response">
                <strong>Agent response</strong>
                <p>{records.responses.get(item.id)!.summary}</p>
                <small>Agent reported · {new Date(records.responses.get(item.id)!.createdAt).toLocaleString()}</small>
              </div>}
            </article>)}
            {!records.instructions.length && <p>No instructions yet.</p>}
          </div>
          {!!records.otherActivity.length && <section className="rn-agent-activity" aria-label="Agent activity">
            <h4>Recent activity</h4>
            {records.otherActivity.slice(-activityLimit).reverse().map(item => <article key={item.id}>
              <header><strong>{item.kind === "response" ? "Agent response" : item.kind === "tool" ? "Tool activity" : item.kind}</strong><small>{new Date(item.createdAt).toLocaleString()}</small></header>
              <p>{item.summary}</p><small>{item.provenance === "observed" ? "Observed by Runium" : "Agent reported"}</small>
            </article>)}
            {records.otherActivity.length > activityLimit && <button type="button" onClick={() => setActivityLimit(limit => limit + 20)}>Show earlier activity</button>}
          </section>}
          <form onSubmit={event => {
            event.preventDefault();
            if (!instruction.trim()) return;
            void run(async () => {
              await agentCollaboration.saveInstruction(projectId, agent.id, instruction.trim(), loadLocalProfile().localId);
              setInstruction("");
              setNotice("Instruction saved. The agent can retrieve it when connected.");
            });
          }}>
            <label htmlFor="rn-agent-instruction">Leave an instruction</label>
            <textarea id="rn-agent-instruction" value={instruction} maxLength={8000} onChange={event => setInstruction(event.target.value)}/>
            <button type="submit" disabled={busy || !grant || !instruction.trim()}>Save instruction</button>
          </form>
          <details className="rn-agent-permissions">
            <summary>Access and permissions</summary>
            {onShareChange && <label className="rn-agent-share">
              <input type="checkbox" disabled={!grant} checked={sharedAgentIds?.includes(agent.id) ?? false}
                onChange={event => onShareChange(event.target.checked
                  ? [...new Set([...(sharedAgentIds ?? []), agent.id])]
                  : (sharedAgentIds ?? []).filter(id => id !== agent.id))}/>
              Share this conversation with {agent.displayName}
            </label>}
            {onShareChange && <p>Shared conversations are available only while the agent has the required read permission.</p>}
            {editingPermissions ? <>
              {permissionFields}
              <button type="button" disabled={busy} onClick={() => void run(async () => {
                await agentCollaboration.updateGrant(projectId, agent.id, permissions);
                setEditingPermissions(false);
                setNotice("Project permissions saved.");
              })}>Save permissions</button>
              <button type="button" onClick={() => setEditingPermissions(false)}>Cancel</button>
            </> : <button type="button" disabled={!grant} onClick={() => {
              setPermissions(grant?.permissions ?? []);
              setEditingPermissions(true);
            }}>Edit permissions</button>}
            <p>Revoking access prevents this agent from using its project grant.</p>
            {grant && <>
              <p>Replacing the credential disconnects existing sessions and keeps this agent's history.</p>
              <button type="button" disabled={busy} onClick={() => void run(async () => {
                setCredential(await agentCollaboration.replaceCredential(projectId, agent.id));
                setNotice("Credential replaced.");
              })}>Replace credential</button>
            </>}
            <button type="button" disabled={busy || !grant} onClick={() => void run(async () => {
              await agentCollaboration.revoke(projectId, agent.id);
              setNotice("Project access revoked.");
            })}>Revoke project access</button>
          </details>
        </section>}
        {adding && <form className="rn-agent-add" onSubmit={event => {
          event.preventDefault();
          if (!name.trim()) return;
          void run(async () => {
            const result = await agentCollaboration.associate(projectId, { displayName: name.trim(), permissions });
            setSelected(result.agent.id);
            setCredential(result.token);
            setName("");
            setPermissions([]);
            setAdding(false);
          });
        }}>
          <label htmlFor="rn-agent-name">Agent name</label>
          <input id="rn-agent-name" value={name} maxLength={80} onChange={event => setName(event.target.value)}/>
          <p>Choose the permissions this agent needs for this project.</p>
          {permissionFields}
          <button type="submit" disabled={busy || !name.trim()}>Associate agent</button>
        </form>}
        {credential && <div className="rn-agent-credential" role="status">
          <strong>Agent credential</strong><p>Copy this credential to the authorized agent now. It is shown once.</p>
          <input aria-label="Agent credential" value={credential} readOnly onFocus={event => event.target.select()}/>
          <p>Set <code>RUNIUM_AGENT_TOKEN</code> in the environment of the MCP client running <code>runium-mcp stdio</code>. Keep the credential secret.</p>
          <button type="button" onClick={() => setCredential("")}>Dismiss credential</button>
        </div>}
        {!adding && <button type="button" className="rn-agent-add-trigger" onClick={() => { setAdding(true); setEditingPermissions(false); setPermissions([]); setCredential(""); setNotice(""); }}>Associate agent</button>}
        {notice && <p role="status" className="rn-agent-notice">{notice}</p>}
      </div>
    </dialog>, document.body)}
  </>;
}
