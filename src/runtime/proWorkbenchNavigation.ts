export type WorkbenchCommand = {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
  unavailable?: string;
};

/** Rank contiguous matches first, then ordered subsequences with word and path boundaries. */
export function workbenchMatch(text: string, query: string): number | null {
  const haystack = text.toLowerCase();
  const needle = query.trim().toLowerCase();
  if (!needle) return 0;
  const exact = haystack.indexOf(needle);
  if (exact >= 0) return 1000 - exact;
  let position = -1, score = 0;
  for (const char of needle) {
    const next = haystack.indexOf(char, position + 1);
    if (next < 0) return null;
    score += next === position + 1 ? 8 : /[\s/_.:-]/.test(haystack[next - 1] ?? "") ? 5 : 1;
    position = next;
  }
  return score - position * 0.01;
}

export function rankWorkbenchItems<T>(items: T[], query: string, label: (item: T) => string, recent: string[] = [], id: (item: T) => string = () => ""): T[] {
  const order = new Map(recent.map((value, index) => [value, index]));
  return items.map((item, index) => ({ item, index, score: workbenchMatch(label(item), query), recent: order.get(id(item)) ?? Infinity }))
    .filter((entry): entry is typeof entry & { score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score || a.recent - b.recent || a.index - b.index)
    .map(entry => entry.item);
}

export function readWorkbenchRecent(projectId: string, kind: "files" | "commands"): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`runium:workbench:recent:${projectId}:${kind}`) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, 40) : [];
  } catch { return []; }
}

export function recordWorkbenchRecent(projectId: string, kind: "files" | "commands", id: string) {
  try {
    const next = [id, ...readWorkbenchRecent(projectId, kind).filter(value => value !== id)].slice(0, 40);
    localStorage.setItem(`runium:workbench:recent:${projectId}:${kind}`, JSON.stringify(next));
  } catch { /* Navigation remains available without storage. */ }
}

export function parseWorkbenchQuery(query: string, mode: "files" | "commands") {
  const prefix = query[0];
  if (prefix === ">") return { kind: "commands" as const, query: query.slice(1).trim() };
  if (prefix === "@") return { kind: "document" as const, query: query.slice(1).trim() };
  if (prefix === "#") return { kind: "workspace" as const, query: query.slice(1).trim() };
  if (prefix === ":") return { kind: "line" as const, query: query.slice(1).trim() };
  return { kind: mode, query: query.trim() };
}

type CommandDefinition = [id: string, category: string, label: string, shortcut?: string, keywords?: string];
const definitions: CommandDefinition[] = [
  ["back", "Go", "Back", "Alt+Left"], ["forward", "Go", "Forward", "Alt+Right"],
  ["last-edit", "Go", "Last Edit Location"], ["symbol-back", "Go", "Previous Symbol Location"], ["symbol-forward", "Go", "Next Symbol Location"],
  ["split-right", "Editor", "Split Right"], ["split-down", "Editor", "Split Down"],
  ["close-tab", "Editor", "Close Active Tab"], ["reopen-tab", "Editor", "Reopen Closed Tab", "Mod+Shift+T"], ["pin-tab", "Editor", "Toggle Pin Active Tab"],
  ["new-file", "File", "New File"], ["new-folder", "File", "New Folder"],
  ["download", "File", "Download Project ZIP"], ["snapshot", "File", "Save Snapshot"],
  ["format", "Editor", "Format Document", "Mod+Shift+F"], ["format-selection", "Editor", "Format Selection"],
  ["format-project", "Editor", "Format Project"], ["organize-imports", "Editor", "Organize Imports", "Mod+Alt+O"],
  ["fix-all", "Editor", "Fix All Auto-Fixable Problems"], ["symbols", "Go", "Workspace Symbols", "", "outline"],
  ["run", "Run", "Run Preview", "Mod+Enter"], ["stop", "Run", "Stop Preview"],
  ["workflows", "Run", "Development Workflows"], ["autorun", "Run", "Toggle Auto-run"],
  ["development-tasks", "Run", "Discover Development Tasks", "", "scripts pipelines launch"],
  ["architecture", "Go", "Inspect Source Architecture", "", "dependencies dependents imports cycles"],
  ["file-history", "File", "Inspect Local File History"],
  ["explorer", "View", "Open Explorer"], ["search", "View", "Search Project Files", "", "find replace"],
  ["settings", "Preferences", "Open Project Settings"], ["snippets", "Preferences", "Project Snippets"],
  ["git", "View", "Open Local Git", "", "source control"], ["terminal", "View", "Open Terminal"],
  ["problems", "View", "Open Problems", "", "diagnostics"], ["tests", "View", "Open Tests"],
  ["build-output", "View", "Open Output"], ["debug-console", "View", "Open Console"],
  ["history", "View", "Open Project History"], ["dependencies", "View", "Open Dependencies"],
  ["step-debugger", "View", "Open JS Step Debugger"],
];

export function createWorkbenchCommands(handlers: Record<string, (() => void) | undefined>, unavailable: Record<string, string> = {}): WorkbenchCommand[] {
  return definitions.flatMap(([id, category, label, shortcut, keywords]) => {
    const run = handlers[id];
    return run ? [{ id, category, label, shortcut, keywords, run, unavailable: unavailable[id] }] : [];
  });
}

export class WorkbenchHistory {
  private entries: string[] = [];
  private index = -1;
  initialize(id: string) { if (!this.entries.length) this.record(id); }
  record(id: string) {
    if (!id || this.entries[this.index] === id) return;
    this.entries = [...this.entries.slice(0, this.index + 1), id].slice(-100);
    this.index = this.entries.length - 1;
  }
  move(direction: -1 | 1) {
    const next = this.index + direction;
    if (next < 0 || next >= this.entries.length) return null;
    this.index = next;
    return this.entries[this.index] ?? null;
  }
  get canBack() { return this.index > 0; }
  get canForward() { return this.index >= 0 && this.index < this.entries.length - 1; }
}

export type WorkbenchLocation = { fileId: string; from: number; to: number };

/** Track explicit symbol jumps without recording ordinary cursor movement. */
export class WorkbenchLocationHistory {
  private entries: WorkbenchLocation[] = [];
  private index = -1;
  record(location: WorkbenchLocation) {
    const current = this.entries[this.index];
    if (current?.fileId === location.fileId && current.from === location.from && current.to === location.to) return;
    this.entries = [...this.entries.slice(0, this.index + 1), { ...location }].slice(-100);
    this.index = this.entries.length - 1;
  }
  move(direction: -1 | 1): WorkbenchLocation | undefined {
    const next = this.index + direction;
    if (next < 0 || next >= this.entries.length) return undefined;
    this.index = next;
    return this.entries[next];
  }
  get canBack() { return this.index > 0; }
  get canForward() { return this.index >= 0 && this.index < this.entries.length - 1; }
}
