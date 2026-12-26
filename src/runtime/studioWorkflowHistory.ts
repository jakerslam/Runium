import type { WorkflowRun } from "./studioWorkflows";

// Session-local results. Do not persist task output, which may contain secrets.
const history = new Map<string, WorkflowRun[]>();

export function rememberWorkflowRun(projectId: string, run: WorkflowRun) {
  if (run.status === "running") return;
  const previous = history.get(projectId) ?? [];
  const bounded = structuredClone(run);
  for (const step of bounded.steps) {
    if (step.output !== undefined) {
      const output = JSON.stringify(step.output);
      if (output && output.length > 16000) step.output = output.slice(0, 16000) + "…";
    }
  }
  history.delete(projectId);
  history.set(projectId, [bounded, ...previous.filter(item => item.id !== run.id)].slice(0, 10));
  if (history.size > 12) history.delete(history.keys().next().value!);
}

export function recentWorkflowRuns(projectId: string): WorkflowRun[] {
  return structuredClone(history.get(projectId) ?? []);
}
