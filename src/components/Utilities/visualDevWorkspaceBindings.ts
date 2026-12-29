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
      if (!await flush()) throw new Error("Save failed. Your changes remain in the workspace. Retry saving from the status bar.");
    },
  };
}
