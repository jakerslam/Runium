import { Layers } from "lucide-react";
import { RUNIUM_HOTSPOTS, type CoordinationSnapshot, type DevelopmentTask } from "../../runtime/coordination/model";
import { overlapAttentionLabel, overlapKindLabel } from "../../runtime/coordination/overlapPresentation";

export function CoordinationOverlapsPanel({
  snapshot,
  tasksById,
}: {
  snapshot: CoordinationSnapshot;
  tasksById: Map<string, DevelopmentTask>;
}) {
  return (
    <>
      {!snapshot.overlaps.length ? (
        <p className="dc-empty">No overlapping scopes or hotspot hits detected across active tasks.</p>
      ) : (
        <ul className="dc-overlap-list">
          {snapshot.overlaps.map(overlap => (
            <li key={overlap.id} className={`dc-overlap dc-sev-${overlap.severity}`}>
              <div className="dc-overlap-head">
                <Layers size={14} aria-hidden="true" />
                <code>{overlap.path}</code>
                <span className="dc-pill">{overlapKindLabel(overlap.kind)}</span>
                <span className="dc-pill dc-overlap-attention">
                  {overlapAttentionLabel(overlap, tasksById)}
                </span>
              </div>
              <p>{overlap.explanation}</p>
              <small>Tasks: {overlap.taskTitles.join(" · ")}</small>
            </li>
          ))}
        </ul>
      )}
      <h3>Known repository merge hotspots</h3>
      <ul className="dc-hotspot-list">
        {RUNIUM_HOTSPOTS.map(hotspot => (
          <li key={hotspot.path}>
            <code>{hotspot.path}</code>
            <span className="dc-muted">{hotspot.commitsInWindow} commits / 100 — {hotspot.reason}</span>
          </li>
        ))}
      </ul>
    </>
  );
}