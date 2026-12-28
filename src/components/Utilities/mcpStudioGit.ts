import type { SandboxProject } from "./codePlaygroundHelpers";
import type { McpWorkspaceHost } from "../../runtime/runiumMcpWorkspace";
import { studioProjectRevisionPayload } from "../../runtime/codeStudioRevision";
import { readProjectForAgent } from "./useProjectBodyLoading";
import { studioAgentAdapters } from "./codeStudioAgentAdapters";

export async function runMcpStudioGit(
  operation: Parameters<McpWorkspaceHost["git"]>[0], args: Record<string, unknown>,
  projects: () => SandboxProject[], activeId: () => string,
  baseline: (id: string) => SandboxProject | null | undefined,
) {
  const visible = projects().find(project => project.id === activeId());
  if (!visible) throw new Error("Project unavailable.");
  const project = operation === "gitStage" ? await readProjectForAgent(visible, baseline(visible.id)) : visible;
  const latest = projects().find(item => item.id === project.id);
  if (activeId() !== project.id || !latest || studioProjectRevisionPayload(latest) !== studioProjectRevisionPayload(visible))
    throw new Error("Workspace changed. Review Git changes again.");
  return studioAgentAdapters({
    currentProject: () => project, isCurrent: id => activeId() === id, canDebug: () => false,
    replaceProject: async () => { throw new Error("Git writes are unavailable."); },
  }).git(operation, args);
}
