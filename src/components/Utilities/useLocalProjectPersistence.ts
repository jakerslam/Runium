import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from "react";
import { recordLibraryActivity } from "../../runtime/projectLibraryModel";
import { sameProject, snapshotProject } from "./projectFileStorage";
import { loadSandboxProjects, saveSandboxProjects } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";

type Conflict = { current: SandboxProject; incoming: SandboxProject | null };
type Setter<T> = Dispatch<SetStateAction<T>>;
type Options = {
  projectsRef: RefObject<SandboxProject[]>;
  knownProjectsRef: RefObject<Map<string, SandboxProject | null>>;
  broadcastChannelRef: RefObject<BroadcastChannel | null>;
  conflictRef: RefObject<boolean>;
  flushLocalRef: RefObject<() => Promise<boolean>>;
  projectsLoaded: boolean;
  storageUnavailable: boolean;
  setSaveState: Setter<"saving" | "saved" | "error">;
  setSaveError: Setter<string>;
  setTabConflict: Setter<Conflict | null>;
};

export function useLocalProjectPersistence({
  projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, flushLocalRef,
  projectsLoaded, storageUnavailable, setSaveState, setSaveError, setTabConflict,
}: Options) {
  const persistenceQueue = useRef<Promise<boolean>>(Promise.resolve(true));
  // Serialize writes and advance the baseline only after the transaction completes.
  const flushLocal = useCallback((): Promise<boolean> => {
    const operation = persistenceQueue.current.then(async () => {
      if (storageUnavailable || !projectsLoaded || conflictRef.current) return false;
      const snapshot = projectsRef.current.map(snapshotProject);
      const baseline = [...knownProjectsRef.current.values()].filter((p): p is SandboxProject => p !== null);
      const changed = snapshot.filter(project => !sameProject(project, knownProjectsRef.current.get(project.id) ?? undefined));
      const removed = baseline.filter(project => !snapshot.some(candidate => candidate.id === project.id));
      if (!changed.length && !removed.length) {
        setSaveState("saved");
        setSaveError("");
        return true;
      }
      setSaveState("saving");
      try {
        const committed = await saveSandboxProjects(snapshot, baseline);
        for (const project of removed) knownProjectsRef.current.set(project.id, null);
        const committedById = new Map(committed.map(project => [project.id, project]));
        for (const project of snapshot) knownProjectsRef.current.set(project.id, snapshotProject(committedById.get(project.id) ?? project));
        for (const project of changed) recordLibraryActivity(project.id, "modified");
        broadcastChannelRef.current?.postMessage(committed.some(project => project.files.some(file => file.unloaded))
          ? { type: "reload-projects" } : committed);
        setSaveError("");
        // A newer edit can arrive while IndexedDB is writing.
        const current = snapshot.length === projectsRef.current.length && snapshot.every((project, index) => sameProject(project, projectsRef.current[index]));
        setSaveState(current ? "saved" : "saving");
        if (!current) window.setTimeout(() => { void flushLocalRef.current(); }, 0);
        return true;
      } catch (error) {
        // A broadcast or a user resolution can arrive while the write is in flight.
        // Never reopen a conflict using an obsolete baseline.
        const baselineChanged = () => {
          const known = [...knownProjectsRef.current.values()].filter((p): p is SandboxProject => p !== null);
          return baseline.length !== known.length || baseline.some(project => !sameProject(project, knownProjectsRef.current.get(project.id) ?? undefined));
        };
        if (conflictRef.current || baselineChanged()) {
          if (!conflictRef.current) window.setTimeout(() => { void flushLocalRef.current(); }, 0);
          return false;
        }
        if (error instanceof Error && error.message.includes("another tab")) {
          try {
            const stored = await loadSandboxProjects();
            if (conflictRef.current || baselineChanged()) return false;
            const current = projectsRef.current.find(project => changed.some(item => item.id === project.id));
            if (current && stored) {
              conflictRef.current = true;
              setTabConflict({ current, incoming: stored.find(project => project.id === current.id) ?? null });
            }
          } catch { /* Keep the original storage error available for retry. */ }
        }
        setSaveError(error instanceof Error ? error.message : "Local storage could not save your changes.");
        setSaveState("error");
        return false;
      }
    });
    persistenceQueue.current = operation.catch(() => false);
    return operation;
  }, [projectsLoaded, storageUnavailable, projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, flushLocalRef, setSaveState, setSaveError, setTabConflict]);
  flushLocalRef.current = flushLocal;
  return flushLocal;
}

// Flush the selected version after the project-change effect schedules saving.
// Otherwise an earlier flush can be followed by a stale "Saving…" state.
export function useConflictChoiceFlush(
  projects: SandboxProject[],
  requested: RefObject<boolean>,
  flush: RefObject<() => Promise<boolean>>,
) {
  useEffect(() => {
    if (!requested.current) return;
    requested.current = false;
    void flush.current();
  }, [projects, requested, flush]);
}

export { persistGitProject } from "./gitProjectIntegration";
