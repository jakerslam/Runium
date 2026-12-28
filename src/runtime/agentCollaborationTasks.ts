import { agentCollaboration } from "./agentCollaboration";
import { LocalCoordinationProvider } from "./coordination/providers";
import type { DevelopmentTask } from "./coordination/model";

// Assign the existing coordination task using the persistent agent identity.
// Task state and revisions remain owned by Development Coordination.
export async function assignCollaborationTask(
  projectId: string, taskId: string, agentId: string, expectedRevision: number,
): Promise<DevelopmentTask> {
  const snapshot = await agentCollaboration.load(projectId);
  const agent = snapshot.agents.find(a => a.id === agentId);
  const grant = snapshot.grants.find(g => g.agentId === agentId && !g.revokedAt);
  if (!agent || !grant) throw new Error("Agent is not associated or has been revoked.");
  const provider = new LocalCoordinationProvider(projectId);
  const task = (await provider.loadSnapshot()).tasks.find(t => t.id === taskId && t.projectId === projectId);
  if (!task) throw new Error("Project task not found.");
  return provider.updateTask(taskId, {
    expectedRevision,
    assignee: { id: agent.id, displayName: agent.displayName, kind: "agent", verification: "local_session" },
  });
}
