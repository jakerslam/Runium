import { useCallback, useEffect, useRef, type RefObject, type Dispatch, type SetStateAction } from "react";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { loadLibraryProject, loadProjectFileContent } from "./codePlaygroundStorage";
import { markProjectRevision, projectRevision } from "./projectFileStorage";
import { trimEditorBodies } from "./projectContentCache";

/** Read one unopened body without materializing the rest of the workspace. */
export async function readFileForAgent(project: SandboxProject, baseline: SandboxProject | null | undefined, fileId: string): Promise<string> {
  const file = project.files.find(item => item.id === fileId);
  if (!file) throw new Error("Project file not found.");
  if (!file.unloaded) return file.content;
  const revision = baseline && projectRevision(baseline);
  if (revision == null) throw new Error("Project revision is unavailable.");
  return loadProjectFileContent(project.id, fileId, revision);
}

/** Materialize an isolated tool snapshot without retaining its bodies in the editor. */
export async function readProjectForAgent(project: SandboxProject, baseline: SandboxProject | null | undefined): Promise<SandboxProject> {
  if (!project.files.some(file => file.unloaded)) return project;
  const revision = baseline && projectRevision(baseline);
  if (revision == null) throw new Error("Project revision is unavailable.");
  const full = await loadLibraryProject(project.id);
  if (projectRevision(full) !== revision) throw new Error("Project changed in another tab. Retry the request.");
  const bodies = new Map(full.files.map(file => [file.id, file.content]));
  return { ...project, files: project.files.map(file => {
    if (!file.unloaded) return file;
    const content = bodies.get(file.id);
    if (content === undefined) throw new Error("Project file contents are missing.");
    const { unloaded: _unloaded, ...metadata } = file;
    return { ...metadata, content };
  }) };
}

/** Keep unchanged unopened files lazy after an approved tool edit. */
export function retainUnloadedAgentFiles(visible: SandboxProject, expected: SandboxProject, next: SandboxProject): SandboxProject {
  const unloaded = new Set(visible.files.filter(file => file.unloaded).map(file => file.id));
  const original = new Map(expected.files.map(file => [file.id, file.content]));
  return { ...next, files: next.files.map(file => unloaded.has(file.id) && original.get(file.id) === file.content
    ? { ...file, content: "", unloaded: true as const } : file) };
}

type Options = {
  projectsRef: RefObject<SandboxProject[]>;
  knownProjectsRef: RefObject<Map<string, SandboxProject | null>>;
  editorActiveFileIdsRef: RefObject<Map<string, string>>;
  setProjects: Dispatch<SetStateAction<SandboxProject[]>>;
  eagerProjectId?: string;
  reportError: (message: string) => void;
};

export function useProjectBodyLoading({ projectsRef, knownProjectsRef, editorActiveFileIdsRef, setProjects, eagerProjectId, reportError }: Options) {
  const fileAccessRef = useRef(new Map<string, Map<string, number>>());
  const loadProjectBodies = useCallback(async (projectId: string, fileId?: string): Promise<SandboxProject> => {
    const current = projectsRef.current.find(project => project.id === projectId);
    if (!current) throw new Error("Project is no longer open.");
    const accessed = fileAccessRef.current.get(projectId) ?? new Map<string, number>();
    fileAccessRef.current.set(projectId, accessed);
    if (fileId) accessed.set(fileId, Date.now());
    if (!current.files.some(file => file.unloaded && (!fileId || file.id === fileId))) return current;
    const baseline = knownProjectsRef.current.get(projectId);
    const revision = baseline && projectRevision(baseline);
    if (revision === undefined || revision === null) throw new Error("Project revision is unavailable. Reopen the project.");
    let bodies: Map<string, string>;
    if (fileId) bodies = new Map([[fileId, await loadProjectFileContent(projectId, fileId, revision)]]);
    else {
      const full = await loadLibraryProject(projectId);
      if (projectRevision(full) !== revision) throw new Error("Project changed in another tab. Reopen the project.");
      bodies = new Map(full.files.map(file => [file.id, file.content]));
    }
    const latestBaseline = knownProjectsRef.current.get(projectId);
    if (!latestBaseline || projectRevision(latestBaseline) !== revision) throw new Error("Project changed while loading. Retry.");
    const fill = (project: SandboxProject) => ({
      ...project, files: project.files.map(file => {
        if (!file.unloaded || !bodies.has(file.id)) return file;
        const { unloaded: _unloaded, ...loaded } = file;
        return { ...loaded, content: bodies.get(file.id)! };
      }),
    });
    const latest = projectsRef.current.find(project => project.id === projectId);
    if (!latest) throw new Error("Project is no longer open.");
    let hydrated = fill(latest);
    let hydratedBaseline = fill(latestBaseline);
    if (fileId && current.files.some(file => file.unloaded)) {
      const protectedIds = new Set([...editorActiveFileIdsRef.current.values(), fileId]);
      const trimmed = trimEditorBodies(hydrated, hydratedBaseline, protectedIds, undefined, undefined, accessed);
      hydrated = trimmed.project;
      hydratedBaseline = trimmed.baseline;
    }
    knownProjectsRef.current.set(projectId, markProjectRevision(hydratedBaseline, revision));
    const next = projectsRef.current.map(project => project.id === projectId ? hydrated : project);
    projectsRef.current = next;
    setProjects(next);
    return hydrated;
  }, [projectsRef, knownProjectsRef, editorActiveFileIdsRef, setProjects]);
  useEffect(() => {
    if (eagerProjectId) void loadProjectBodies(eagerProjectId).catch(error => reportError(error instanceof Error ? error.message : "Could not load project."));
  }, [eagerProjectId, loadProjectBodies, reportError]);
  return loadProjectBodies;
}
