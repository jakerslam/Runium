import type { Dispatch, RefObject, SetStateAction } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";

/** Publish Git's source changes through the same project save queue as the editor. */
export async function persistGitProject(
  project: SandboxProject,
  projects: RefObject<SandboxProject[]>,
  setProjects: Dispatch<SetStateAction<SandboxProject[]>>,
  flush: () => Promise<boolean>,
  append: boolean,
) {
  const next = append ? [...projects.current, project] : projects.current.map(item => item.id === project.id ? project : item);
  projects.current = next;
  setProjects(next);
  if (!await flush()) throw new Error("Git is stored, but the project source could not be saved. Export a backup before leaving.");
}
