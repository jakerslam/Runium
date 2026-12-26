import React from "react";
import { Check, ChevronDown, CircleAlert, Code2, FileDiff, LoaderCircle, Minus, Search, TestTube2 } from "lucide-react";
import type { ExecutionEvent } from "../../runtime/vibeCollaboration";
import { proposalLineDelta, type VibeProposal } from "./codeStudioVibePresentation";

function ActivityIcon({ event }: { event: ExecutionEvent }) {
  if (event.state === "failed") return <CircleAlert size={15}/>;
  if (event.state === "cancelled") return <Minus size={15}/>;
  if (event.state === "running") return <LoaderCircle size={15}/>;
  if (/test/i.test(event.label)) return <TestTube2 size={15}/>;
  if (/search|inspect/i.test(event.label)) return <Search size={15}/>;
  if (/file|change|context/i.test(event.label)) return <Code2 size={15}/>;
  return <Check size={15}/>;
}

export function VibeTurnActivity({ events, proposals = [], onReview }: {
  events: ExecutionEvent[]; proposals?: VibeProposal[]; onReview: () => void;
}) {
  if (!events.length && !proposals.length) return null;
  const deltas = proposals.map(proposalLineDelta);
  const added = deltas.reduce((sum, delta) => sum + delta.added, 0);
  const removed = deltas.reduce((sum, delta) => sum + delta.removed, 0);
  const approximate = deltas.some(delta => delta.approximate);
  return <div className="rn-vibe-turn-activity">
    {events.length > 0 && <div className="rn-vibe-turn-events" aria-label="Agent activity">
      {events.map(event => <details key={event.id} className={"is-" + event.state}>
        <summary><span className="rn-vibe-event-icon"><ActivityIcon event={event}/></span>
          <span>{event.label}</span><small>{event.state}</small><ChevronDown size={13}/></summary>
        <p>{event.detail || "No additional details."}</p>
      </details>)}
    </div>}
    {proposals.length > 0 && <div className="rn-vibe-inline-changes">
      <button type="button" className="rn-vibe-inline-changes-head" onClick={onReview}>
        <FileDiff size={15}/><span>{proposals.length} proposed change{proposals.length === 1 ? "" : "s"}</span>
        <span className="rn-vibe-delta-add">{approximate ? "~" : ""}+{added}</span><span className="rn-vibe-delta-remove">{approximate ? "~" : ""}−{removed}</span>
        <small>Review changes</small><ChevronDown size={13}/>
      </button>
      <div className="rn-vibe-inline-file-list">{proposals.map((proposal, index) => <button type="button" key={proposal.path + index} onClick={onReview} title={"Review " + proposal.path}>
        <Code2 size={14}/><span>{proposal.path}</span><span className="rn-vibe-delta-add">{deltas[index]!.approximate ? "~" : ""}+{deltas[index]!.added}</span><span className="rn-vibe-delta-remove">{deltas[index]!.approximate ? "~" : ""}−{deltas[index]!.removed}</span>
      </button>)}</div>
    </div>}
  </div>;
}
