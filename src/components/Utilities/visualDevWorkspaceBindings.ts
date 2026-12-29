import type { Dispatch, RefObject, SetStateAction } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";

export function visualDevWorkspaceBindings(options: {
  projects: RefObject<SandboxProject[]>;
  setProjects: Dispatch<SetStateAction<SandboxProject[]>>;
  flush: () => Promise<boolean>;
  projectId: string;
}) {
  const { projects, setProjects, flush, projectId } = options;
  return {
    getProject() {
      const current = projects.current.find(project => project.id === projectId);
      if (!current) throw new Error("Project is unavailable.");
      return current;
    },
    async persist(before: SandboxProject, after: SandboxProject) {
      const current = projects.current.find(project => project.id === before.id);
      if (!current || await studioProjectRevisionId(current) !== await studioProjectRevisionId(before)) throw new Error("Project changed. Select the element again.");
      if (projects.current.find(project => project.id === before.id) !== current) throw new Error("Project changed while preparing the save. Select the element again.");
      const next = projects.current.map(project => project.id === after.id ? after : project);
      projects.current = next;
      setProjects(next);
      try {
        if (!await flush()) throw new Error("Save failed. Select the element and try again.");
      } catch (error) {
        // Roll back only our own unchanged optimistic value. A later edit must
        // remain in the workspace for the normal conflict and recovery flow.
        if (projects.current.find(project => project.id === after.id) === after) {
          const restored = projects.current.map(project => project.id === after.id ? before : project);
          projects.current = restored;
          setProjects(restored);
        }
        throw error;
      }
    },
  };
}
