import React, { useState } from "react";
import { Check, ChevronDown, CircleAlert, Code2, FileDiff, ArrowRight, LoaderCircle, Minus, Search, TestTube2 } from "lucide-react";
import type { ExecutionEvent } from "../../runtime/vibeCollaboration";
import { proposalDiffRows, proposalLineDelta, type VibeProposal, type VibeReviewRecord } from "./codeStudioVibePresentation";

function ActivityIcon({ event }: { event: ExecutionEvent }) {
  if (event.state === "failed") return <CircleAlert size={16}/>;
  if (event.state === "cancelled") return <Minus size={16}/>;
  if (event.state === "running" || event.state === "pending") return <LoaderCircle size={16}/>;
  if (/test/i.test(event.label)) return <TestTube2 size={16}/>;
  if (/search|inspect/i.test(event.label)) return <Search size={16}/>;
  if (/file|change|context/i.test(event.label)) return <Code2 size={16}/>;
  return <Check size={16}/>;
}

function ProposalDiff({ proposal }: { proposal: VibeProposal }) {
  const diff = proposalDiffRows(proposal);
  return <pre className="rn-vibe-inline-diff" aria-label={"Inline changes in " + proposal.path}>
    {proposal.op === "rename" ? <span>Rename to {proposal.to}</span> :
      proposal.op === "package-add" || proposal.op === "package-remove" ? <span>{proposal.op} {proposal.packageName}</span> :
      diff.rows.map((row, index) => row.kind === "skip" ? <span key={index}>⋯ {row.skipped} unchanged lines</span> :
        <span className={"is-" + row.kind} key={index}>{row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " "} {row.text || " "}</span>)}
  </pre>;
}

function InlineProposal({ proposal, delta, onReview }: {
  proposal: VibeProposal; delta: ReturnType<typeof proposalLineDelta>; onReview: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return <div className="rn-vibe-file-entry">
    <button type="button" className="rn-vibe-file-review" title={"Review " + proposal.path} onClick={onReview}><FileDiff size={15}/><span>{proposal.path}</span>
      <small className="rn-vibe-delta-add">{delta.approximate ? "~" : ""}+{delta.added}</small>
      <small className="rn-vibe-delta-remove">{delta.approximate ? "~" : ""}−{delta.removed}</small></button>
    <details onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary aria-label={ "Expand changes in " + proposal.path} title="Inspect diff"><ChevronDown size={15}/></summary>
      {expanded && <ProposalDiff proposal={proposal}/>}
    </details>
  </div>;
}

export function VibeTurnActivity({ events, proposals = [], records = [], onReview }: {
  events: ExecutionEvent[]; proposals?: VibeProposal[]; records?: VibeReviewRecord[]; onReview: () => void;
}) {
  if (!events.length && !proposals.length && !records.length) return null;
  const deltas = proposals.map(proposalLineDelta);
  const added = deltas.reduce((sum, delta) => sum + delta.added, 0);
  const removed = deltas.reduce((sum, delta) => sum + delta.removed, 0);
  const approximate = deltas.some(delta => delta.approximate);
  const transport = events.filter(event => /^(Request submitted|Project context prepared|No project files attached|.+ response)$/.test(event.label));
  const groups: ExecutionEvent[][] = [];
  for (const event of events.filter(item => !transport.includes(item))) {
    const last = groups.at(-1);
    if (last?.[0]?.label === event.label && last[0].state === event.state) last.push(event);
    else groups.push([event]);
  }
  return <div className="rn-vibe-turn-activity">
    {groups.length > 0 && <div className="rn-vibe-turn-events" aria-label="Agent activity">
      {groups.map(group => {
        const event = group[0]!;
        return <details key={event.id} className={"is-" + event.state}>
          <summary><span className="rn-vibe-event-icon"><ActivityIcon event={event}/></span>
            <span>{event.label}{group.length > 1 ? " · " + group.length + " times" : ""}</span>
            {event.state !== "done" && <small>{event.state === "review" ? "Awaiting approval" : event.state}</small>}<ChevronDown size={14}/></summary>
          {group.map(item => <p key={item.id}>{item.detail || "No additional details."}</p>)}
        </details>;
      })}
    </div>}
    {proposals.length > 0 && <div className="rn-vibe-inline-changes">
      <div className="rn-vibe-change-heading">
        <button type="button" className="rn-vibe-change-title" onClick={onReview}>{proposals.length} proposed change{proposals.length === 1 ? "" : "s"}</button>
        <small>{proposals.length} file{proposals.length === 1 ? "" : "s"}</small>
      </div>
      <div className="rn-vibe-inline-file-list">{proposals.map((proposal, index) =>
        <InlineProposal key={proposal.path + index} proposal={proposal} delta={deltas[index]!} onReview={onReview}/>)}</div>
      <footer className="rn-vibe-review-footer">
        <span><span className="rn-vibe-delta-add">{approximate ? "~" : ""}+{added}</span> <span className="rn-vibe-delta-remove">{approximate ? "~" : ""}−{removed}</span></span>
        <button type="button" className="rn-vibe-review-action" onClick={onReview}>Review changes <ArrowRight size={14}/></button>
      </footer>
    </div>}
    {records.length > 0 && <div className="rn-vibe-inline-changes">
      <div className="rn-vibe-change-heading"><strong>Reviewed changes</strong></div>
      <div className="rn-vibe-inline-file-list">{records.map((record, index) => <div className="rn-vibe-reviewed-file" key={record.path + index}>
        <FileDiff size={15}/><span>{record.path}</span><small>{record.status}</small>
        <small className="rn-vibe-delta-add">+{record.added}</small><small className="rn-vibe-delta-remove">−{record.removed}</small>
      </div>)}</div>
    </div>}
    {transport.length > 0 && <details className="rn-vibe-response-details">
      <summary>Response details <ChevronDown size={13}/></summary>
      {transport.map(event => <p key={event.id}><strong>{event.label}</strong> · {event.state}<br/>{event.detail}</p>)}
    </details>}
  </div>;
}
