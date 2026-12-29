import { loadLibraryProjects } from "../components/Utilities/codePlaygroundStorage";
import { HOME_SETTING_INDEX } from "../components/homeSettingsIndex";
import { readLibraryState } from "./projectLibraryModel";
import { LocalCoordinationProvider } from "./coordination/providers";
import { readSearchPulls } from "./coordination/searchPullCache";
import { localConversationRepository } from "./vibeConversationRepository";
import { workspaceSearchEntries, type WorkspaceSearchEntry } from "./workspaceSearch";

const pages = [
  { id: "overview", name: "Overview", description: "Runium home" },
  { id: "library", name: "Project library", description: "Browse projects and folders" },
  { id: "development", name: "Development", description: "Tasks and pull requests" },
  { id: "import", name: "Import projects", description: "Import files and archives" },
  { id: "github", name: "Import from GitHub", description: "Connect a repository" },
  { id: "templates", name: "Templates", description: "Browse project starters" },
  { id: "integrations", name: "Integrations", description: "Manage connections" },
  { id: "trash", name: "Trash", description: "Restore deleted projects" },
  { id: "settings", name: "Settings", description: "Workspace preferences" },
];
const actions = [{ id: "new", name: "New project", description: "Create a development workspace" }];

export function staticWorkspaceSearchEntries(): WorkspaceSearchEntry[] {
  return [
    ...workspaceSearchEntries({ pages, actions }),
    ...HOME_SETTING_INDEX.map(item => ({
      category: "Pages" as const, id: "setting:" + item.tab + ":" + item.id,
      title: item.label, description: "Settings · " + item.description, keywords: item.keywords,
    })),
  ];
}

/** Read navigation metadata from the same local repositories used by the UI.
 * No network requests, source code, or message contents enter the search index. */
export async function loadWorkspaceSearchEntries(): Promise<WorkspaceSearchEntry[]> {
  const [projects, snapshot] = await Promise.all([
    loadLibraryProjects(), new LocalCoordinationProvider("*").loadSnapshot(),
  ]);
  const state = readLibraryState(localStorage);
  const visible = projects.filter(project => !state.projects[project.id]?.deleted);
  const names = new Map(visible.map(project => [project.id, project.name]));
  const allowed = (id: string) => names.has(id) || id === "default";
  const tasks = snapshot.tasks.filter(task => allowed(task.projectId));
  const sessions: { id: string; title: string; projectId: string; description: string; updatedAt: number }[] = [];
  // Bound concurrent reads while still making every visible project searchable.
  for (let offset = 0; offset < visible.length; offset += 6) {
    await Promise.all(visible.slice(offset, offset + 6).map(async project => {
      try {
        const collection = await localConversationRepository.load(project.id);
        if (!collection) return;
        for (const thread of [collection.active, ...collection.archived]) sessions.push({
          id: thread.id, title: thread.title, projectId: project.id,
          description: names.get(project.id) ?? "Project", updatedAt: thread.updatedAt,
        });
      } catch { /* A damaged conversation should not hide other projects. */ }
    }));
  }
  return [
    ...staticWorkspaceSearchEntries(),
    ...workspaceSearchEntries({
      projects: visible.map(project => ({ id: project.id, name: project.name,
        description: project.github?.repository ?? "Local project", updatedAt: state.projects[project.id]?.opened })),
      sessions,
      tasks: tasks.map(task => ({ id: task.id, title: task.title, projectId: task.projectId,
        description: (names.get(task.projectId) ?? "Workspace") + " · " + task.status.replaceAll("_", " "), updatedAt: task.updatedAt })),
      pullRequests: [
        ...readSearchPulls().map(pull => ({ ...pull, title: "#" + pull.number + " " + pull.title, description: pull.projectId })),
      ],
    }),
  ];
}

export const WORKSPACE_SESSION_TARGET_KEY = "runium:workspace-search:session:v1";
