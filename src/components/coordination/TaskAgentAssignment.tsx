import { useEffect, useState } from "react";
import { agentCollaboration, type AgentCollaborationSnapshot } from "../../runtime/agentCollaboration";
import { assignCollaborationTask } from "../../runtime/agentCollaborationTasks";
import type { DevelopmentTask } from "../../runtime/coordination/model";

export function TaskAgentAssignment({ task, onAssigned }: {
  task: DevelopmentTask;
  onAssigned: (task: DevelopmentTask) => void;
}) {
  const [snapshot, setSnapshot] = useState<AgentCollaborationSnapshot | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    setSnapshot(null);
    setSelected("");
    const refresh = () => {
      void agentCollaboration.load(task.projectId).then(value => {
        if (live) setSnapshot(value);
      }).catch(() => { if (live) setError("Could not load project agents."); });
    };
    refresh();
    const unsubscribe = agentCollaboration.subscribe(task.projectId, refresh);
    return () => { live = false; unsubscribe(); };
  }, [task.projectId, task.id]);
  const agents = snapshot?.agents.filter(agent =>
    snapshot.grants.some(grant => grant.agentId === agent.id && !grant.revokedAt)) ?? [];
  if (!agents.length) return error ? <p role="status">{error}</p> : null;
  return <div className="dc-detail-section">
    <label>Assign project agent
      <select value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Select agent</option>
        {agents.map(agent => <option key={agent.id} value={agent.id}>{agent.displayName}</option>)}
      </select>
    </label>
    <button type="button" className="dc-btn" disabled={!selected || busy} onClick={() => {
      setBusy(true);
      setError("");
      void assignCollaborationTask(task.projectId, task.id, selected, task.revision).then(updated => {
        onAssigned(updated);
        setSelected("");
      }).catch(reason => setError(reason instanceof Error ? reason.message : "Assignment failed."))
        .finally(() => setBusy(false));
    }}>Assign</button>
    {error && <p role="status">{error}</p>}
  </div>;
}
