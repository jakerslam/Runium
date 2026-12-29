import { AlertTriangle, CheckCircle2, Clock, ExternalLink, Layers } from "lucide-react";
import type { MergeCandidate } from "../../runtime/coordination/model";
import { evaluateMergeReadiness } from "../../runtime/coordination/overlap";
import { buildMergeQueueEntries } from "../../runtime/coordination/mergeQueueStacks";

function readinessLabel(state: ReturnType<typeof evaluateMergeReadiness>["state"]) {
  if (state === "ready") return "Ready to merge";
  if (state === "pending") return "Checks running";
  if (state === "blocked") return "Blocked";
  if (state === "requires_authorization") return "Needs sync";
  return "Unknown";
}

function MergeQueueRow({
  candidate,
  index,
  advanced,
  stacked,
  linkedProjects,
  onOpenInVibe,
}: {
  candidate: MergeCandidate;
  index: number;
  advanced: boolean;
  stacked?: boolean;
  linkedProjects: { id: string; name: string }[];
  onOpenInVibe: (number: number, projectId: string) => void;
}) {
  const readiness = evaluateMergeReadiness(candidate);
  const testRemoval = candidate.blockers.find(b => b.id.startsWith("tests-removed"));
  return (
    <li className={`dc-queue-item ${stacked ? "dc-queue-stacked-member" : ""}`}>
      <div className="dc-queue-head">
        <span className="dc-queue-order">{index}</span>
        <div>
          <a href={candidate.url} target="_blank" rel="noreferrer" className="dc-queue-title">
            PR #{candidate.pullRequestNumber} {candidate.title} <ExternalLink size={12} aria-hidden="true" />
          </a>
          <div className="dc-queue-sub">
            <code>{candidate.headBranch}</code> → <code>{candidate.baseBranch}</code>
            {(candidate.aheadBy !== undefined || candidate.behindBy !== undefined) && (
              <span className="dc-queue-divergence">
                {candidate.aheadBy !== undefined && ` · +${candidate.aheadBy}`}
                {candidate.behindBy !== undefined && ` · −${candidate.behindBy} behind`}
              </span>
            )}
          </div>
        </div>
        <div className="dc-queue-badges">
          {candidate.draft && <span className="dc-pill dc-queue-draft">Draft</span>}
          {stacked && <span className="dc-pill dc-queue-stack">Stack</span>}
          <span className={`dc-pill dc-readiness-${readiness.state}`}>{readinessLabel(readiness.state)}</span>
        </div>
      </div>
      {testRemoval && (
        <p className="dc-queue-test-warn">
          <AlertTriangle size={12} aria-hidden="true" /> {testRemoval.summary}
        </p>
      )}
      {!!linkedProjects.length && /^[a-f0-9]{40}$/i.test(candidate.headSha) && (
        <div className="dc-queue-handoff">
          {linkedProjects.length === 1
            ? <button type="button" onClick={() => onOpenInVibe(candidate.pullRequestNumber, linkedProjects[0]!.id)}>Review in Vibe Code</button>
            : <select aria-label={`Review PR #${candidate.pullRequestNumber} in project`} value="" onChange={event => {
                if (event.target.value) onOpenInVibe(candidate.pullRequestNumber, event.target.value);
              }}>
                <option value="">Review in Vibe Code…</option>
                {linkedProjects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>}
        </div>
      )}
      {advanced && (
        <ul className="dc-check-list">
          {readiness.checks.map(check => (
            <li key={check.label} className={`dc-check dc-check-${check.status}`}>
              {check.status === "pass" ? <CheckCircle2 size={13} /> : check.status === "pending" ? <Clock size={13} /> : <AlertTriangle size={13} />}
              <span>{check.label}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function CoordinationMergeQueue({
  candidates,
  advanced,
  linkedProjects = [],
  onOpenInVibe = () => undefined,
}: {
  candidates: MergeCandidate[];
  advanced: boolean;
  linkedProjects?: { id: string; name: string }[];
  onOpenInVibe?: (number: number, projectId: string) => void;
}) {
  const entries = buildMergeQueueEntries(candidates);
  let order = 0;

  if (!entries.length) {
    return <p className="dc-empty">No open pull requests in the queue.</p>;
  }

  return (
    <ul className="dc-queue-list">
      {entries.map(entry => {
        if (entry.kind === "single") {
          order += 1;
          return (
            <MergeQueueRow key={entry.candidate.id} candidate={entry.candidate} index={order} advanced={advanced} linkedProjects={linkedProjects} onOpenInVibe={onOpenInVibe} />
          );
        }
        return (
          <li key={entry.members.map(m => m.id).join("-")} className="dc-queue-stack">
            <div className="dc-queue-stack-label">
              <Layers size={14} aria-hidden="true" /> Stacked integration ({entry.members.length} PRs)
            </div>
            <ul>
              {entry.members.map(member => {
                order += 1;
                return (
                  <MergeQueueRow
                    key={member.id}
                    candidate={member}
                    index={order}
                    advanced={advanced}
                    linkedProjects={linkedProjects}
                    onOpenInVibe={onOpenInVibe}
                    stacked
                  />
                );
              })}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
