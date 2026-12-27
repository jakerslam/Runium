import { useEffect, type RefObject, type Dispatch, type SetStateAction } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { loadSandboxProjects } from "./codePlaygroundStorage";
import { sameProject } from "./projectFileStorage";

type Setter<T> = Dispatch<SetStateAction<T>>;
type Conflict = { current: SandboxProject; incoming: SandboxProject | null };
type Options = {
  projectsLoaded: boolean;
  projectsRef: RefObject<SandboxProject[]>;
  knownProjectsRef: RefObject<Map<string, SandboxProject | null>>;
  broadcastChannelRef: RefObject<BroadcastChannel | null>;
  conflictRef: RefObject<boolean>;
  setProjects: Setter<SandboxProject[]>;
  setActiveProjectId: Setter<string>;
  setTabConflict: Setter<Conflict | null>;
};

export function useProjectBroadcast({ projectsLoaded, projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, setProjects, setActiveProjectId, setTabConflict }: Options) {
  useEffect(() => {
    if (!projectsLoaded || !("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("lycium-code-studio-projects");
    broadcastChannelRef.current = channel;
    channel.onmessage = async (event: MessageEvent<unknown>) => {
      const data = event.data as unknown;
      const incoming = Array.isArray(data) ? data as SandboxProject[]
        : data && typeof data === "object" && "type" in data && data.type === "reload-projects"
          ? await loadSandboxProjects().catch(() => null) : null;
      if (!incoming) return;
      const merged = [...projectsRef.current];
      let nextConflict: { current: SandboxProject; incoming: SandboxProject | null } | null = null;
      for (const remoteProject of incoming) {
        const localIndex = merged.findIndex((project) => project.id === remoteProject.id);
        const localProject = localIndex >= 0 ? merged[localIndex] : undefined;
        const knownProject = knownProjectsRef.current.get(remoteProject.id);
        const localChanged = Boolean(localProject && knownProject && !sameProject(localProject, knownProject));
        const remoteChanged = !knownProject || !sameProject(remoteProject, knownProject ?? undefined);
        if (localProject && localChanged && remoteChanged && !sameProject(localProject, remoteProject)) {
          nextConflict ??= { current: localProject, incoming: remoteProject };
          knownProjectsRef.current.set(remoteProject.id, remoteProject);
          continue;
        }
        if (localIndex >= 0 && remoteChanged) merged[localIndex] = remoteProject;
        else if (localIndex < 0) merged.push(remoteProject);
        knownProjectsRef.current.set(remoteProject.id, remoteProject);
      }
      const incomingIds = new Set(incoming.map((project) => project.id));
      for (let index = merged.length - 1; index >= 0; index -= 1) {
        const localProject = merged[index];
        if (incomingIds.has(localProject.id)) continue;
        const knownProject = knownProjectsRef.current.get(localProject.id);
        if (!knownProject) continue;
        if (!sameProject(localProject, knownProject)) nextConflict ??= { current: localProject, incoming: null };
        else merged.splice(index, 1);
        knownProjectsRef.current.set(localProject.id, null);
      }
      if (nextConflict) { conflictRef.current = true; setTabConflict(nextConflict); }
      if (merged.length === projectsRef.current.length && merged.every((project, index) => sameProject(project, projectsRef.current[index]))) return;
      setProjects(merged);
      if (merged[0]) setActiveProjectId((current) => merged.some((project) => project.id === current) ? current : merged[0].id);
    };
    return () => { channel.close(); broadcastChannelRef.current = null; };
  }, [projectsLoaded, projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, setProjects, setActiveProjectId, setTabConflict]);
}
