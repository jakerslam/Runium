import { useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, AlertCircle, CheckCircle2, Circle, PanelLeftClose, PanelLeftOpen, XCircle, Clock3, FileCode2 } from "lucide-react";
import type { VibeProposal } from "./codeStudioVibePresentation";
import type { SandboxProject } from "./codePlaygroundHelpers";
import type { ExecutionEvent } from "../../runtime/vibeCollaboration";

const stateLabels = { pending: "Pending", running: "Running", done: "Completed", failed: "Failed", cancelled: "Cancelled", review: "Awaiting approval" };
const stateIcons = { pending: Circle, running: Activity, done: CheckCircle2, failed: AlertCircle, cancelled: XCircle, review: Clock3 };

export function isInspectorProposalStale(proposal: VibeProposal, project: SandboxProject) {
  if (proposal.op === "package-add" || proposal.op === "package-remove") {
    return project.packages.includes(proposal.packageName!) !== proposal.beforeExists;
  }
  const file = project.files.find(item => item.name === proposal.path);
  return !!file !== proposal.beforeExists || (!!file && file.content !== proposal.before) ||
    (proposal.op === "rename" && project.files.some(item => item.name === proposal.to));
}

export function InspectorEmpty({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rn-inspector-empty"><strong>{title}</strong><p>{children}</p></div>;
}

export function VibeExecutionInspector({ events }: { events: ExecutionEvent[] }) {
  const groups = new Map<string, ExecutionEvent[]>();
  for (const event of events) {
    const key = event.sessionId ?? event.id;
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return <section className="rn-inspector-panel" aria-label="Execution progress">
    <header className="rn-inspector-header"><strong>Execution progress</strong><span>{events.some(e => e.state === "running") ? "Running" : events.some(e => e.state === "review") ? "Awaiting approval" : events.some(e => e.state === "pending") ? "Pending" : "Idle"}</span></header>
    {events.length === 0 ? <InspectorEmpty title="No activity yet">Agent and terminal activity will appear here.</InspectorEmpty> :
      <div className="rn-inspector-activity">{[...groups].map(([id, items]) => <div key={id} className="rn-inspector-activity-group">
        {items.map(item => {
          const Icon = stateIcons[item.state];
          return <details key={item.id} className={"rn-inspector-event is-" + item.state}>
            <summary><Icon size={15} aria-hidden="true"/><span>{item.label}</span><small>{stateLabels[item.state]}</small></summary>
            {item.detail && <pre>{item.detail}</pre>}
            {Number.isFinite(item.time) && <time dateTime={new Date(item.time).toISOString()}>{new Date(item.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>}
          </details>;
        })}
      </div>)}</div>}
  </section>;
}

export function VibeSourceInspector({ explorer, editor, fallback, filename }: {
  explorer: ReactNode; editor: ReactNode; fallback: ReactNode; filename?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileExplorerOpen, setMobileExplorerOpen] = useState(false);
  const [width, setWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("runium:vibe:explorer-width"));
      return saved >= 120 && saved <= 260 ? saved : 172;
    } catch { return 172; }
  });
  useEffect(() => {
    try { localStorage.setItem("runium:vibe:explorer-width", String(width)); } catch { /* Storage may be unavailable. */ }
  }, [width]);
  const root = useRef<HTMLDivElement>(null);
  return <div className="rn-vibe-source rn-inspector-source" ref={root} data-explorer-collapsed={collapsed} data-mobile-explorer={mobileExplorerOpen} style={{ "--inspector-explorer-width": width + "px" } as React.CSSProperties}>
    <div className="rn-inspector-explorer" hidden={collapsed && !mobileExplorerOpen} onClick={event => {
      if ((event.target as Element).closest('[data-file-name-id], nav button')) setMobileExplorerOpen(false);
    }}>
      <div className="rn-inspector-mobile-explorer-heading"><strong>Explorer</strong><button type="button" onClick={() => setMobileExplorerOpen(false)}>Close</button></div>
      {explorer ?? fallback}
    </div>
    {!collapsed && <div className="rn-inspector-explorer-resize" role="separator" aria-label="Resize Explorer" aria-orientation="vertical" aria-valuemin={120} aria-valuemax={260} aria-valuenow={width} tabIndex={0}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId) && root.current) setWidth(Math.max(120, Math.min(260, event.clientX - root.current.getBoundingClientRect().left))); }}
      onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); setWidth(w => Math.max(120, Math.min(260, w + (event.key === "ArrowRight" ? 10 : -10)))); } }}/>}
    <section className="rn-inspector-editor">
      <header className="rn-inspector-header">
        <button type="button" className="rn-inspector-desktop-toggle" aria-label={collapsed ? "Open Explorer" : "Collapse Explorer"} title={collapsed ? "Open Explorer" : "Collapse Explorer"} onClick={() => setCollapsed(v => !v)}>{collapsed ? <PanelLeftOpen size={16}/> : <PanelLeftClose size={16}/>}</button>
        <button type="button" className="rn-inspector-mobile-toggle" aria-label="Open Explorer" onClick={() => setMobileExplorerOpen(true)}><PanelLeftOpen size={16}/></button>
        <FileCode2 size={14} aria-hidden="true"/><strong title={filename}>{filename ?? "Source"}</strong>
      </header>
      <div className="rn-inspector-editor-body">{editor}</div>
    </section>
  </div>;
}
