import { homeGreeting } from "../runtime/homeGreeting";
import { HomeWelcome, HomeDashboardHeader } from "./HomeWelcome";
import { searchHomeSettings } from "./homeSettingsIndex";
import { HomePageHeader } from "./HomePageHeader";
import { HomeTemplateArtwork } from "./HomeTemplateArtwork";
import { ProjectCardArt } from "./ProjectCardArt";
import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArrowDownToLine, Atom, Blocks, Braces, FileCode2, LayoutTemplate, Palette, BookOpen, Check, ChevronDown, ChevronRight, ChevronsUpDown, Code2, Download, FileArchive, FilePlus, Files, Folder, FolderPlus, GitBranch, Grid2X2, Home, Info, List, Menu, MoreHorizontal, Plug, Plus, Search, Settings, SlidersHorizontal, Star, SunMoon, Terminal, Trash2, User, X } from "lucide-react";
import { loadLibraryProjects, loadLibraryProject, loadSandboxProjects, saveSandboxProjects, deleteProjectSnapshots, loadProjectThumbnail, updateProjectThumbnail } from "./Utilities/codePlaygroundStorage";
import { makeProject, PRESETS, type SandboxProject } from "./Utilities/codePlaygroundHelpers";
import { downloadArchive } from "./Utilities/codeStudioDownloads";
import { studioConfirm, studioPrompt } from "./Utilities/RuniumDialog";
import { readStudioArchive, readStudioUploads } from "./Utilities/codeStudioProjectImports";
import { createWorkspaceBackup, readWorkspaceBackupWithLibrary } from "../runtime/workspaceBackup";
import { createTemplateFromProject, instantiateProjectFromTemplate, loadCustomTemplates, deleteCustomTemplate, duplicateCustomTemplate, updateCustomTemplate, updateCustomTemplateProject, importCustomTemplates, serializeCustomTemplates } from "../runtime/codeStudioTemplates";
import { emptyMetadata, LIBRARY_KEY, readLibraryState, reconcileLibraryState, writeLibraryState, projectTechnology, selectLibraryProjects, type LibraryMetadata, type LibraryState } from "../runtime/projectLibraryModel";
import { AccountAvatar, AccountSignInDialog } from "./AccountIdentity";
import { useRuniumAccount, signOutOfRunium } from "../runtime/runiumAccount";
import { FeedbackDialog } from "./FeedbackDialog";
import { GithubMark } from "./Utilities/GithubMark";
import { ActionMenu } from "./Utilities/ActionMenu";
import { nextProjectCopyName } from "../runtime/projectCopyName";
import { RuniumSpinner } from "./Utilities/RuniumSpinner";
import { DevelopmentCoordination } from "./DevelopmentCoordination";
import { IntegrationsPage } from "./IntegrationsPage";
import { GitHubAccountPanel, GitHubRepositoryBrowser } from "./GitHubConnectionPanel";
import { useGitHubConnection } from "../runtime/githubConnection";
import { parseGitHubImport, githubClient } from "../runtime/codeStudioGitHub";
import { SettingsPage, SETTINGS_TABS, type SettingsTab } from "./SettingsPage";
import { applyThemePreferences, loadThemePreferences, saveThemePreferences, type ThemePreferences } from "../runtime/themePreferences";
import { exportProfileBundle, loadLocalProfile, profileInitials, saveLocalProfile, type LocalProfile } from "../runtime/localProfile";
import "./projectLibrary.css";
import "./homeCraftsmanship.css";

const pages = ["overview", "library", "development", "import", "templates", "integrations", "trash", "settings"] as const;
type Page = typeof pages[number] | "github";
const labels: Record<Page, string> = { overview: "Overview", library: "Library", development: "Development", import: "Import", github: "Import from GitHub", templates: "Templates", integrations: "Integrations", trash: "Trash", settings: "Settings" };
const icons = { overview: Home, library: BookOpen, development: GitBranch, import: ArrowDownToLine, templates: Files, integrations: Blocks, trash: Trash2, settings: Settings };
function decodeHashPart(value: string | undefined): string | undefined {
  try { return value ? decodeURIComponent(value) : undefined; } catch { return undefined; }
}
function pageFromHash(): Page {
  const name = location.hash.split("/")[2];
  if (name === "github") return "github";
  return pages.find(p => p === name) ?? (location.hash ? "library" : location.pathname.replace(/\/$/, "").endsWith("/projects") ? "library" : "overview");
}
function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function formatBytes(n: number) {
  if (n < 1024) return Math.round(n) + " B";
  const unit = Math.min(4, Math.floor(Math.log(n) / Math.log(1024)));
  return (n / 1024 ** unit).toFixed(1) + " " + ["B", "KB", "MB", "GB", "TB"][unit];
}
function dateLabel(value: number) {
  if (!value) return "Recently";
  const d = new Date(value), today = new Date();
  return d.toDateString() === today.toDateString() ? "Today" : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}
function pref(key: string, fallback: string) {
  try { return localStorage.getItem("runium:home:" + key) ?? fallback; } catch { return fallback; }
}
function setPref(key: string, value: string) {
  try { localStorage.setItem("runium:home:" + key, value); } catch { /* optional preference */ }
}
function projectIcon(technology: string) {
  return technology === "Python" ? Terminal : technology.includes("React") ? Code2 : technology.includes("HTML") ? Grid2X2 : Code2;
}

export function ProjectLibrary({ onSearchWorkspace }: { onSearchWorkspace?: () => void }) {
  const [page, setPage] = useState<Page>(pageFromHash);
  const [projects, setProjects] = useState<SandboxProject[]>([]);
  const [state, setState] = useState<LibraryState>(() => readLibraryState(localStorage));
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [technology, setTechnology] = useState("");
  const [git, setGit] = useState("");
  const [collection, setCollection] = useState("");
  const [sort, setSort] = useState(() => pref("sort", "opened"));
  const [layout, setLayout] = useState(() => pref("layout", "grid"));
  const [collapsed, setCollapsed] = useState(() => pref("collapsed", "false") === "true");
  const [mobileNav, setMobileNav] = useState(false);
  const [newDialog, setNewDialog] = useState(false);
  const [details, setDetails] = useState<SandboxProject | null>(null);
  const detailsRef = useRef<HTMLDialogElement>(null);
  const [selectedPreset, setSelectedPreset] = useState("vanilla");
  const [newName, setNewName] = useState("Untitled Project");
  const [selected, setSelected] = useState<string[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(60);
  const [gitUrl, setGitUrl] = useState("");
  const gitAccount = useGitHubConnection();
  const gitToken = gitAccount?.token ?? "";
  const [gitBranch, setGitBranch] = useState("");
  const [branchLoading, setBranchLoading] = useState(false);
  const [gitBranches, setGitBranches] = useState<string[]>([]);
  const [gitFullHistory, setGitFullHistory] = useState(false);
  const [gitScope, setGitScope] = useState("");
  const [gitController, setGitController] = useState<AbortController | null>(null);
  const thumbnailInput = useRef<HTMLInputElement>(null);
  const thumbnailProject = useRef("");
  const [thumbnailVersions, setThumbnailVersions] = useState<Record<string, number>>({});
  const refreshThumbnail = (id: string) => setThumbnailVersions(old => ({ ...old, [id]: (old[id] ?? 0) + 1 }));
  const [busy, setBusy] = useState(false);
  const [importController, setImportController] = useState<AbortController | null>(null);
  const [templates, setTemplates] = useState(loadCustomTemplates);
  const [previewTemplate, setPreviewTemplate] = useState<string | null>(null);
  const [updateTemplateId, setUpdateTemplateId] = useState<string | null>(null);
  const [templateSearch, setTemplateSearch] = useState("");
  const [settingsSearch, setSettingsSearch] = useState("");
  const [storage, setStorage] = useState("");
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>(() => {
    const tab = location.hash.split("/")[3];
    return SETTINGS_TABS.find(([id]) => id === tab)?.[0] ?? "profile";
  });
  const [focusSetting, setFocusSetting] = useState<{ id: string; request: number } | undefined>(() => {
    const id = decodeHashPart(location.hash.split("/")[4]);
    return id ? { id, request: Date.now() } : undefined;
  });
  const account = useRuniumAccount();
  const [greetingDate, setGreetingDate] = useState(() => new Date());
  useEffect(() => {
    const nextDay = new Date();
    nextDay.setHours(24, 0, 0, 0);
    const timer = window.setTimeout(() => setGreetingDate(new Date()), Math.max(1000, nextDay.getTime() - Date.now()));
    const refresh = () => { if (document.visibilityState === "visible") setGreetingDate(new Date()); };
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [greetingDate]);
  const [accountDialog, setAccountDialog] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profile, setProfile] = useState<LocalProfile>(loadLocalProfile);
  function updateProfile(next: LocalProfile) {
    setProfile(next);
    saveLocalProfile(next);
  }
  const [themePrefs, setThemePrefs] = useState<ThemePreferences>(loadThemePreferences);
  function updateTheme(patchPrefs: Partial<ThemePreferences>) {
    const next = { ...themePrefs, ...patchPrefs };
    setThemePrefs(next);
    saveThemePreferences(next);
    applyThemePreferences(next);
  }
  const fileRef = useRef<HTMLInputElement>(null);
  const importKind = useRef<"zip" | "folder" | "files" | "backup" | "templates">("zip");
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.title;
    document.title = labels[page] + " · Runium";
    return () => { document.title = previous; };
  }, [page]);
  useEffect(() => {
    if (!mobileNav && !profileMenuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMobileNav(false); setProfileMenuOpen(false); }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobileNav, profileMenuOpen]);
  useEffect(() => {
    const change = () => {
      setPage(pageFromHash()); setMobileNav(false); setSelected([]);
      const parts = location.hash.split("/");
      const tab = parts[3];
      if (pageFromHash() === "settings") {
        setSettingsTab(SETTINGS_TABS.find(([id]) => id === tab)?.[0] ?? "profile");
        const id = decodeHashPart(parts[4]);
        setFocusSetting(id ? { id, request: Date.now() } : undefined);
      }
      if (parts[2] === "new") {
        setPage("library");
        setSelectedPreset("vanilla"); setNewName("Untitled Project"); setNewDialog(true);
        history.replaceState(null, "", "#/home/library");
      }
    };
    window.addEventListener("hashchange", change);
    if (location.hash === "#/home/new") change();
    void loadLibraryProjects().then(setProjects).catch(() => setError("Could not open local project storage.")).finally(() => setLoaded(true));
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === LIBRARY_KEY || event.key === null) setState(readLibraryState(localStorage));
      if (event.key === "runium:project-library:index:v1" || event.key === null)
        void loadLibraryProjects().then(setProjects).catch(() => setError("Could not refresh local projects."));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => { if (newDialog && !dialogRef.current?.open) dialogRef.current?.showModal(); }, [newDialog]);
  useEffect(() => { if (details && !detailsRef.current?.open) detailsRef.current?.showModal(); }, [details]);
  useEffect(() => {
    if (page === "settings") {
      void navigator.storage?.estimate?.().then(s => setStorage(formatBytes(s.usage ?? 0) + " used of " + formatBytes(s.quota ?? 0) + " available")).catch(() => setStorage("Storage estimate unavailable"));
      void navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    }
  }, [page]);
  function selectSettingsTab(tab: SettingsTab, settingId?: string) {
    setSettingsTab(tab);
    setFocusSetting(settingId ? { id: settingId, request: Date.now() } : undefined);
    setSettingsSearch("");
    const hash = "/home/settings/" + tab;
    if (location.hash !== "#" + hash) location.hash = hash;
  }
  function navigate(p: Page) { location.hash = "/home/" + p; setSelected([]); setPage(p); setMobileNav(false); setError(""); setNotice(""); }
  function updateState(next: LibraryState) {
    try {
      const merged = reconcileLibraryState(readLibraryState(localStorage), next, state);
      writeLibraryState(localStorage, merged); setState(merged); return true;
    } catch (reason) {
      setError(reason instanceof Error && reason.message.includes("another tab") ? reason.message : "Could not save library details. Check browser storage."); return false;
    }
  }
  function patch(id: string, changes: Partial<LibraryMetadata>) {
    return updateState({ ...state, projects: { ...state.projects, [id]: { ...emptyMetadata(), ...state.projects[id], ...changes } } });
  }
  async function save(next: SandboxProject[]) {
    try {
      const canonical = await loadSandboxProjects() ?? [];
      const byId = new Map(canonical.map(p => [p.id, p]));
      const desired = new Set(next.map(p => p.id));
      const replacements = new Map(next.map(p => [p.id, p]));
      const original = new Map(projects.map(p => [p.id, p]));
      const merged = canonical.filter(p => !original.has(p.id) || desired.has(p.id)).map(p => {
        const replacement = replacements.get(p.id);
        if (replacement && original.has(p.id) && original.get(p.id)?.name !== replacement.name &&
            p.name !== original.get(p.id)?.name && p.name !== replacement.name)
          throw new Error("Project name changed in another tab. Refresh and try again.");
        return replacement && original.get(p.id)?.name !== replacement.name ? { ...p, name: replacement.name } : p;
      });
      for (const p of next) if (!byId.has(p.id)) merged.push(p);
      const committed = await saveSandboxProjects(merged, canonical);
      setProjects(committed.map(p => ({ ...p, files: p.files.map(f => ({ ...f, content: "" })) })));
      return true;
    }
    catch (reason) { setError(reason instanceof Error && reason.message.includes("another tab") ? reason.message : "Could not save projects. Download a backup before retrying."); return false; }
  }
  function openProject(id: string, created = false) {
    const now = Date.now();
    if (!patch(id, { opened: now, ...(created ? { created: now, modified: now } : {}) })) return;
    try { localStorage.setItem("lycium.code-studio.active-project.v1", id); } catch { setError("Could not open project in this browser."); return; }
    location.hash = "/studio/" + encodeURIComponent(id);
  }
  function addMetadata(ids: string[], imported?: LibraryState) {
    const now = Date.now(), next = { ...state.projects };
    for (const id of ids) next[id] = imported?.projects[id] ?? { ...emptyMetadata(), created: now, modified: now };
    return updateState({ projects: next, collections: [...new Set([...state.collections, ...(imported?.collections ?? [])])].sort() });
  }
  async function addProject(p: SandboxProject) {
    if (await save([...projects, p])) { setNewDialog(false); openProject(p.id, true); }
  }
  function newProject(preset = "vanilla") { setSelectedPreset(preset); setNewName("Untitled Project"); setNewDialog(true); }
  async function createCollection() {
    const name = (await studioPrompt("New folder name", ""))?.trim();
    if (!name) return;
    if (state.collections.includes(name)) { setError("A folder with that name already exists."); return; }
    updateState({ ...state, collections: [...state.collections, name].sort() });
  }
  async function manageCollection(rename: boolean) {
    if (!collection) return;
    const name = rename ? (await studioPrompt("Rename folder", collection))?.trim() : "";
    if (rename && (!name || name === collection)) return;
    if (rename && state.collections.includes(name!)) { setError("A folder with that name already exists."); return; }
    if (!rename && !await studioConfirm("Delete this folder? Its projects will remain in the library.", "Delete folder")) return;
    const records = { ...state.projects };
    for (const [id, m] of Object.entries(records)) if (m.collection === collection) records[id] = { ...m, collection: name ?? "" };
    if (updateState({ projects: records, collections: state.collections.filter(c => c !== collection).concat(name ? [name] : []).sort() })) setCollection(name ?? "");
  }
  async function action(p: SandboxProject, action: string) {
    setError("");
    const m = state.projects[p.id] ?? emptyMetadata();
    if (action === "open") { openProject(p.id); return; }
    if (action === "favorite") { patch(p.id, { favorite: !m.favorite }); return; }
    if (action === "rename") {
      const name = (await studioPrompt("Rename project", p.name))?.trim();
      if (name && await save(projects.map(x => x.id === p.id ? { ...x, name } : x))) patch(p.id, { modified: Date.now() });
    } else if (action === "duplicate") {
      const full = await loadLibraryProject(p.id).catch(() => null);
      if (!full) { setError("Could not load project source."); return; }
      const copy = { ...structuredClone(full), id: crypto.randomUUID(), name: nextProjectCopyName(p.name, projects.map(project => project.name)) };
      if (await save([...projects, copy])) {
        addMetadata([copy.id]);
        if (m.thumbnail) patch(copy.id, { thumbnail: m.thumbnail });
        try {
          const thumbnail = await loadProjectThumbnail(p.id);
          if (thumbnail?.image) await updateProjectThumbnail(copy.id, () => ({
            id: copy.id, automatic: false, image: thumbnail.image
          }));
          refreshThumbnail(copy.id);
          setNotice("Project duplicated.");
        } catch {
          setNotice("Project duplicated. Its cached thumbnail could not be copied.");
        }
      }
    } else if (action === "move") {
      const name = (await studioPrompt("Move to folder (leave blank for no folder)", m.collection))?.trim();
      if (name === undefined) return;
      const collections = name ? [...new Set([...state.collections, name])].sort() : state.collections;
      updateState({ ...state, collections, projects: { ...state.projects, [p.id]: { ...m, collection: name } } });
    } else if (action === "source" || action === "backup") {
      try {
        const full = await loadLibraryProject(p.id);
        if (action === "source") downloadArchive(full.name, full.files, full.folders ?? []);
        else downloadJson(full.name + ".runium.json", createWorkspaceBackup([full], { projects: { [p.id]: m }, collections: m.collection ? [m.collection] : [] }));
      } catch { setError("Could not load project source."); }
    }
    else if (action === "archive") patch(p.id, { archived: !m.archived });
    else if (action === "trash") {
      if (await studioConfirm("Move " + p.name + " to Trash? You can restore it later.", "Move to Trash")) patch(p.id, { deleted: true, deletedAt: Date.now() });
    } else if (action === "restore") patch(p.id, { deleted: false, deletedAt: undefined, archived: false });
    else if (action === "delete") {
      if (await studioConfirm("Permanently delete " + p.name + " and its saved history? This cannot be undone.", "Delete permanently") && await save(projects.filter(x => x.id !== p.id))) {
        const records = { ...state.projects }; delete records[p.id]; updateState({ ...state, projects: records });
        void updateProjectThumbnail(p.id, () => undefined).catch(() => setError("Project removed, but its cached thumbnail could not be cleared."));
        void deleteProjectSnapshots(p.id).catch(() => setError("Project removed, but its saved history could not be cleared."));
      }
    } else if (action === "details") setDetails(p);
    else if (action === "thumbnail") { thumbnailProject.current = p.id; thumbnailInput.current?.click(); }
    else if (action === "remove-thumbnail") {
      try { await updateProjectThumbnail(p.id, () => undefined); patch(p.id, { thumbnail: undefined }); refreshThumbnail(p.id); setNotice("Thumbnail removed and automatic capture disabled."); }
      catch { setError("Could not remove the cached thumbnail."); }
    }
    else if (action === "template") {
      const name = (await studioPrompt("Template name", p.name))?.trim();
      if (name) {
        try { createTemplateFromProject(await loadLibraryProject(p.id), name); setTemplates(loadCustomTemplates()); setNotice("Template saved."); }
        catch { setError("Could not save template."); }
      }
    }
  }
  async function manageTemplate(id: string, action: string) {
    const template = templates.find(item => item.id === id);
    if (!template) return;
    if (action === "description") {
      const description = await studioPrompt("Template description", template.description);
      if (description !== null) setTemplates(updateCustomTemplate(id, { description }));
    } else if (action === "rename") {
      const name = (await studioPrompt("Rename template", template.name))?.trim();
      if (name) setTemplates(updateCustomTemplate(id, { name }));
    } else if (action === "duplicate") setTemplates(duplicateCustomTemplate(id));
    else if (action === "update") setUpdateTemplateId(updateTemplateId === id ? null : id);
    else if (action === "delete" && await studioConfirm("Delete this custom template?", "Delete template")) setTemplates(deleteCustomTemplate(id));
  }
  async function importGitHub(input: string) {
    if (busy) return;
    setBusy(true); setError(""); setGitUrl(input);
    const controller = new AbortController(); setGitController(controller);
    try {
      const parsed = parseGitHubImport(input);
      const base = makeProject(parsed.repository.split("/")[1]!, "blank"); base.files = [];
      const prefixes = gitScope.split("\n").map(path => path.trim()).filter(Boolean);
      if (prefixes.length) {
        if (gitFullHistory) throw new Error("Scoped imports do not include Git history. Turn off full history.");
        const client = githubClient(gitToken, controller.signal);
        const branch = parsed.ref ?? ((input === gitUrl ? gitBranch : "") || (await client.branches(parsed.repository)).defaultBranch);
        const { project } = await client.download(parsed.repository, branch, base, prefixes);
        if (await save([...projects, project])) { setPage("library"); openProject(project.id, true); }
        return;
      }
      const repo = await (await import("../runtime/codeStudioGit")).openStudioGit(base);
      await repo.cloneGitHub(parsed.repository, parsed.ref ?? (input === gitUrl ? gitBranch || undefined : undefined), gitToken, controller.signal, gitFullHistory);
      const project = await repo.readWorkingTree(base);
      if (await save([...projects, project])) { setPage("library"); openProject(project.id, true); }
    } catch (reason) { setError(controller.signal.aborted ? "Import cancelled. Existing projects were preserved." : reason instanceof Error ? reason.message : "Import failed."); }
    finally { setBusy(false); setGitController(null); }
  }

  function chooseFile(kind: typeof importKind.current) {
    importKind.current = kind;
    const input = fileRef.current; if (!input) return;
    input.value = ""; input.multiple = kind === "folder" || kind === "files";
    input.accept = kind === "zip" ? ".zip" : kind === "backup" || kind === "templates" ? ".json,application/json" : "";
    if (kind === "folder") input.setAttribute("webkitdirectory", ""); else input.removeAttribute("webkitdirectory");
    input.click();
  }
  async function importFiles(files: File[]) {
    if (!files.length) return;
    const kind = importKind.current;
    const controller = new AbortController(); setImportController(controller);
    setBusy(true); setError(""); setNotice("");
    try {
      if (kind === "templates") { setTemplates(importCustomTemplates(await files[0]!.text())); setNotice("Templates imported."); return; }
      let incoming: SandboxProject[];
      let importedLibrary: LibraryState | undefined;
      if (kind === "backup") {
        const restored = await readWorkspaceBackupWithLibrary(files[0]!);
        incoming = restored.projects; importedLibrary = restored.library;
      }
      else {
        const data = kind === "zip" ? await readStudioArchive(files[0]!, controller.signal) : { files: await readStudioUploads(files, controller.signal), folders: [] };
        if (!data.files.length) throw new Error("No files found in this import.");
        const name = kind === "folder" ? files[0]!.webkitRelativePath.split("/")[0]! : files[0]!.name.replace(/\.zip$/i, "");
        incoming = [{ id: crypto.randomUUID(), name, files: data.files, folders: data.folders, packages: [] }];
      }
      if (!await studioConfirm("Import " + incoming.length + " project(s) as new copies?", "Import")) return;
      if (await save([...projects, ...incoming])) {
        const metadataSaved = addMetadata(incoming.map(p => p.id), importedLibrary);
        navigate("library");
        if (metadataSaved) setNotice("Projects imported.");
        else setError("Projects imported, but their library details could not be saved. Check browser storage.");
      }
    } catch (e) {
      if (controller.signal.aborted) setNotice("Import cancelled.");
      else setError(e instanceof Error ? e.message : "Import failed.");
    } finally { setBusy(false); setImportController(null); }
  }
  const visible = useMemo(() => selectLibraryProjects(projects, state, page === "trash"
    ? { query: "", tab: "trash", technology: "", git: "", collection: "", sort }
    : { query, tab, technology, git, collection, sort }), [projects, state, query, tab, page, technology, git, collection, sort]);
  const hasFilters = !!(query || technology || git || collection || tab !== "all");
  useEffect(() => { setVisibleLimit(60); setSelected([]); }, [query, technology, git, collection, tab, sort, page]);
  function clearFilters() { setQuery(""); setTechnology(""); setGit(""); setCollection(""); setTab("all"); }
  const recent = useMemo(() => selectLibraryProjects(projects, state, { query: "", tab: "all", technology: "", git: "", collection: "", sort: "opened" }).slice(0, 6), [projects, state]);
  const overviewFavorites = useMemo(() => {
    const continued = new Set(recent.slice(0, 4).map(project => project.id));
    return selectLibraryProjects(projects, state, { query: "", tab: "favorites", technology: "", git: "", collection: "", sort: "opened" })
      .filter(project => !continued.has(project.id)).slice(0, 6);
  }, [projects, state, recent]);
  const technologies = useMemo(() => [...new Set(projects.map(projectTechnology))].sort(), [projects]);
  const presets = ["blank", "vanilla", "reactTypescript", "typescript", "python", "website", ...Object.keys(PRESETS).filter(k => !["blank", "vanilla", "reactTypescript", "typescript", "python", "website"].includes(k))].filter(k => PRESETS[k]);
  function bulk(kind: "archive" | "trash" | "restore") {
    void (async () => {
      if (kind === "trash" && !await studioConfirm("Move selected projects to Trash?", "Move to Trash")) return;
      const records = { ...state.projects };
      for (const id of selected) records[id] = { ...emptyMetadata(), ...records[id],
        ...(kind === "archive" ? { archived: true } : kind === "trash" ? { deleted: true, deletedAt: Date.now() } : { deleted: false, deletedAt: undefined, archived: false }) };
      if (updateState({ ...state, projects: records })) setSelected([]);
    })();
  }
  const templateGroups = [
    { name: "Websites", keys: ["website", "studioAtlas", "vanilla", "landing", "form", "bootstrap"] },
    { name: "Application starters", keys: ["taskManager", "dashboard", "portfolio"] },
    { name: "Frontend applications", keys: ["reactTypescript", "typescript", "counter", "gridCard"] },
    { name: "Frameworks", keys: ["vueCounter", "svelteCounter", "solidCounter", "preactCounter", "litCounter"] },
    { name: "Python", keys: ["python"] },
    { name: "Learning and experimentation", keys: ["canvas", "animation", "svg", "fetchDemo", "chart", "jquery", "gsap", "three"] },
  ];
  const groupedKeys = new Set(templateGroups.flatMap(group => group.keys));
  templateGroups.push({ name: "Other starters", keys: presets.filter(k => !groupedKeys.has(k)) });
  function card(p: SandboxProject) {
    const m = state.projects[p.id] ?? emptyMetadata(), tech = projectTechnology(p), Icon = projectIcon(tech);
    const actions = m.deleted ? [["restore", "Restore"], ["delete", "Delete permanently"]] : [
      ["open", "Open in Studio"], ["details", "Project details"], ["rename", "Rename"], ["duplicate", "Duplicate"], ["favorite", m.favorite ? "Remove favorite" : "Add to favorites"],
      ["move", "Move to folder"], ["source", "Export source ZIP (excludes secrets)"], ["backup", "Export backup (excludes secrets)"], ["template", "Save as template"],
      ["thumbnail", "Set thumbnail"], ["remove-thumbnail", "Remove thumbnail"],
      ["archive", m.archived ? "Unarchive" : "Archive"], ["trash", "Move to Trash"]
    ];
    return <article className={"home-card " + (layout === "list" ? "home-card-list" : "")} key={p.id}>
      {(page === "library" || page === "trash") && <label className={"home-card-select " + (selected.includes(p.id) ? "is-selected" : "")}>
        <input type="checkbox" aria-label={"Select " + p.name} checked={selected.includes(p.id)} onChange={() => setSelected(old => old.includes(p.id) ? old.filter(id => id !== p.id) : [...old, p.id])} />
      </label>}
      <button className="home-card-open" disabled={m.deleted} onClick={() => openProject(p.id)} aria-label={"Open " + p.name}>
        <ProjectCardArt key={p.id + ":" + (thumbnailVersions[p.id] ?? 0)} project={p} technology={tech} designated={m.thumbnail} />
        <span className="home-card-info"><strong>{p.name}</strong><span>{tech}{p.github && <GitBranch size={13} />}</span><small>{m.deleted ? (m.deletedAt ? "Moved to Trash " + dateLabel(m.deletedAt) : "In Trash") : "Edited " + dateLabel(m.modified)}{layout === "list" && m.opened && !m.deleted ? " · Opened " + dateLabel(m.opened) : ""}</small></span>
      </button>
      <div className="home-menu-wrap">
        <ActionMenu label={"Actions for " + p.name} icon={<MoreHorizontal size={19} />} items={actions.map(([id, label]) => ({
          id: id!, label: label!, destructive: id === "delete" || id === "trash",
          group: m.deleted ? undefined : ["open", "details", "rename", "duplicate"].includes(id!) ? "Project" : ["favorite", "move"].includes(id!) ? "Organize" : ["source", "backup", "template", "thumbnail", "remove-thumbnail"].includes(id!) ? "Export and assets" : "Lifecycle"
        }))} onAction={id => void action(p, id)} />
      </div>
      {!m.deleted && <button type="button" className={"home-favorite-toggle " + (m.favorite ? "is-favorite" : "")} aria-label={(m.favorite ? "Remove favorite " : "Favorite ") + p.name} aria-pressed={m.favorite} onClick={() => void action(p, "favorite")}><Star size={16} fill={m.favorite ? "currentColor" : "none"}/></button>}
    </article>;
  }
  const grid = (items: SandboxProject[]) => <div className={"home-projects " + (layout === "list" ? "is-list" : "")}>{items.map(card)}</div>;
  return <section className={"runium-home " + (collapsed ? "is-collapsed" : "")} aria-label="Runium Home">
    <header className="home-mobile-bar">
      <button type="button" className="home-icon-button home-mobile-toggle" aria-label="Toggle navigation" onClick={() => setMobileNav(!mobileNav)}><Menu size={18} /></button>
      <a className="home-brand" href="#/home/overview"><Code2 size={19} /> <span>Runium</span></a>
      <button type="button" className="home-new" onClick={() => newProject()} disabled={!loaded}><Plus size={15} /> New</button>
    </header>
    <div className="home-body">
      <aside className={"home-sidebar " + (mobileNav ? "mobile-open" : "")}>
        <div className="home-sidebar-top">
          <a className="home-brand" href="#/home/overview" title="Runium Overview"><Code2 size={19} /><span>Runium</span></a>
          <button type="button" className="home-icon-button home-collapse" onClick={() => { setCollapsed(!collapsed); setPref("collapsed", String(!collapsed)); }} aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>{collapsed ? "»" : "«"}</button>
        </div>
        {onSearchWorkspace && <button type="button" className="home-sidebar-search" onClick={onSearchWorkspace} title="Search workspace" aria-keyshortcuts="Control+K Meta+K"><Search size={16} aria-hidden="true" /><span>Search workspace</span></button>}
        {page !== "settings" && <button type="button" className="home-new home-sidebar-new" onClick={() => newProject()} disabled={!loaded} title="New project"><Plus size={16} /><span>New project</span></button>}
        <div className="home-sidebar-scroll">
          {page === "settings" ? (
            <nav aria-label="Settings navigation">
              <button type="button" onClick={() => navigate("overview")}><span>← Back to app</span></button>
              <span className="home-nav-heading" aria-hidden="true">Settings</span>
              {collapsed && <button type="button" className="home-expand-settings-search" aria-label="Expand settings navigation" onClick={() => { setCollapsed(false); setPref("collapsed", "false"); }}><Search size={16}/></button>}
              <label className="home-settings-search"><Search size={15} aria-hidden="true"/><input type="search" aria-label="Find a setting" placeholder="Find a setting" value={settingsSearch} onChange={e => setSettingsSearch(e.target.value)} /></label>
              {settingsSearch.trim() ? <div className="home-settings-results" aria-label="Matching settings">
                {searchHomeSettings(settingsSearch).map(item => <button key={item.id} type="button" onClick={() => selectSettingsTab(item.tab, item.id)}>
                  <Search size={14} aria-hidden="true"/><span><strong>{item.label}</strong><small>{item.description}</small></span>
                </button>)}
                {!searchHomeSettings(settingsSearch).length && <p role="status">No settings match. Try a different search.</p>}
              </div> : SETTINGS_TABS.map(([id, label]) => {
                const Icon = id === "profile" ? User : id === "preferences" ? SlidersHorizontal : id === "connections" ? Plug : id === "workspace" ? Folder : Info;
                return (
                  <button key={id} type="button" aria-current={settingsTab === id ? "page" : undefined} onClick={() => selectSettingsTab(id)}>
                    <Icon size={16} aria-hidden="true" /><span>{label}</span>
                  </button>
                );
              })}
            </nav>
          ) : (
            <>
              <nav aria-label="Home navigation"><a className="home-mobile-studio" href={import.meta.env.BASE_URL + "workspace"}>Workspace</a>{([
                ["Workspace", ["overview", "library", "development"]],
                ["Resources", ["import", "templates", "integrations"]],
                ["Manage", ["trash", "settings"]],
              ] as const).map(([group, items]) => <div className="home-nav-group" key={group}>
                <span className="home-nav-heading" aria-hidden="true">{group}</span>
                {items.map(p => { const Icon = icons[p]; return <button key={p} type="button" title={labels[p]} aria-label={labels[p]} aria-current={page === p ? "page" : undefined} onClick={() => navigate(p)}><Icon size={16} aria-hidden="true" /><span>{labels[p]}</span></button>; })}
              </div>)}</nav>
              {!!recent.length && <div className="home-recent"><h2>Recent projects</h2>{recent.map(p => <button key={p.id} type="button" title={p.name} onClick={() => openProject(p.id)}><Folder size={14} /><span>{p.name}</span></button>)}</div>}
            </>
          )}
        </div>
        <div className="home-sidebar-footer">
          {profileMenuOpen && (
            <div className="home-profile-menu" role="menu" aria-label="Profile menu">
              <div className="home-profile-menu-head">
                <span className="home-avatar" aria-hidden="true">
                  {account.account ? <AccountAvatar account={account.account} /> : profile.avatarDataUrl ? <img src={profile.avatarDataUrl} alt="" /> : profileInitials(profile.displayName)}
                </span>
                <div>
                  <strong>{account.account?.displayName ?? profile.displayName}</strong>
                  <small>{account.account ? "Runium account" : "Local profile"}</small>
                </div>
              </div>
              {account.account ? <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); void signOutOfRunium(); }}><User size={15} /><span>Sign out</span></button> : <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); setAccountDialog(true); }}><User size={15} /><span>Sign in to Runium</span></button>}
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); navigate("settings"); selectSettingsTab("profile"); }}><User size={15} /><span>{account.account ? "Account settings" : "Edit profile"}</span></button>
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); navigate("settings"); selectSettingsTab("preferences"); }}><Settings size={15} /><span>Settings</span></button>
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); navigate("settings"); selectSettingsTab("connections"); }}><Plug size={15} /><span>Connections</span></button>
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); navigate("settings"); selectSettingsTab("preferences"); }}><SunMoon size={15} /><span>Appearance</span></button>
              <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); downloadJson("runium-profile.json", exportProfileBundle()); }}><Download size={15} /><span>Export profile</span></button>
            </div>
          )}
          <FeedbackDialog iconOnly={collapsed} />
          <button type="button" className="home-profile-trigger" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen(v => !v)} title={account.account ? `${account.account.displayName} (Runium account)` : `${profile.displayName} (Local profile)`}>
            <span className="home-avatar is-sm" aria-hidden="true">
              {account.account ? <AccountAvatar account={account.account} /> : profile.avatarDataUrl ? <img src={profile.avatarDataUrl} alt="" /> : profileInitials(profile.displayName)}
            </span>
            <span className="home-profile-name">{account.account?.displayName ?? profile.displayName}</span>
            <ChevronsUpDown size={14} aria-hidden="true" />
          </button>
        </div>
      </aside>
      {accountDialog && <AccountSignInDialog onClose={() => setAccountDialog(false)} />}
      <div className="home-content">
        {error && <div role="alert" className="home-message is-error"><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={() => setError("")}><X size={16}/></button></div>}{notice && <p role="status" className="home-notice">{notice}</p>}
        {(account.status === "error" || account.status === "expired" || account.status === "unverified") && <div className="home-message" role="status"><span>{account.message}</span><button type="button" onClick={() => setAccountDialog(true)}>Account options</button></div>}
        {!loaded && <RuniumSpinner label="Loading projects…" />}
        {(page === "library" || page === "trash") && <>
          <HomePageHeader page={page} />
          {page === "library" && <><div className="home-tabs" aria-label="Project categories">{[["all","Projects"],["favorites","Favorites"],["archived","Archived"]].map(([id,label]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id!)}>{label}</button>)}</div>
          {state.collections.length > 0 && tab !== "archived" && <nav className="home-folder-nav" aria-label="Library folders">
            <button type="button" aria-pressed={!collection} onClick={() => setCollection("")}><Files size={15}/>All projects</button>
            {state.collections.map(folder => <button type="button" key={folder} aria-pressed={collection === folder} onClick={() => setCollection(folder)}><Folder size={15}/>{folder}</button>)}
          </nav>}
          <div className="home-toolbar">
            <label className="home-search"><Search size={17} /><input aria-label="Search projects" placeholder="Search projects" type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
            <details className="home-filter-disclosure" onKeyDown={event => {
              if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); }
            }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}>
              <summary><SlidersHorizontal size={15} aria-hidden="true" /> Filters{[technology, git, collection].filter(Boolean).length > 0 ? " (" + [technology, git, collection].filter(Boolean).length + ")" : ""}</summary>
              <div className="home-filter-panel">
                <label>Technology<select aria-label="Filter technology" value={technology} onChange={e => setTechnology(e.target.value)}><option value="">All technologies</option>{technologies.map(t => <option key={t}>{t}</option>)}</select></label>
                <label>Git status<select aria-label="Filter Git status" value={git} onChange={e => setGit(e.target.value)}><option value="">Any Git status</option><option value="connected">Connected</option><option value="local">Local only</option></select></label>
                <label>Folder<select aria-label="Filter folder" value={collection} onChange={e => setCollection(e.target.value)}><option value="">All folders</option>{state.collections.map(c => <option key={c}>{c}</option>)}</select></label>
                <button type="button" onClick={() => { setTechnology(""); setGit(""); setCollection(""); }}>Clear filters</button>
              </div>
            </details>
            <select aria-label="Sort projects" value={sort} onChange={e => { setSort(e.target.value); setPref("sort", e.target.value); }}><option value="opened">Recently opened</option><option value="modified">Recently modified</option><option value="created">Recently created</option><option value="name">Name</option></select>
            <div className="home-view-toggle"><button aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => { setLayout("grid"); setPref("layout", "grid"); }}><Grid2X2 size={17} /></button><button aria-label="List view" aria-pressed={layout === "list"} onClick={() => { setLayout("list"); setPref("layout", "list"); }}><List size={18} /></button></div>
          </div>
          {!!(technology || git || collection) && <div className="home-applied-filters" aria-label="Applied filters">
            {technology && <button onClick={() => setTechnology("")}>Technology: {technology} <X size={13}/></button>}
            {git && <button onClick={() => setGit("")}>Git: {git === "local" ? "Local only" : "Connected"} <X size={13}/></button>}
            {collection && <button onClick={() => setCollection("")}>Folder: {collection} <X size={13}/></button>}
          </div>}
          <div className="home-folder-tools"><button onClick={() => navigate("github")}><GithubMark size={16} /> Import from GitHub</button><button onClick={() => void createCollection()}><FolderPlus size={16} /> New folder</button>{collection && <><button onClick={() => void manageCollection(true)}>Rename folder</button><button onClick={() => void manageCollection(false)}>Delete folder</button></>}</div></>}
          {!!selected.length && <div className="home-folder-tools" role="group" aria-label="Bulk project actions">
            <span>{selected.length} selected</span>
            {page !== "trash" && <><button onClick={() => bulk("archive")}>Archive selected</button><button onClick={() => bulk("trash")}>Move selected to Trash</button></>}
            {(page === "trash" || tab === "archived") && <button onClick={() => bulk("restore")}>Restore selected</button>}<button onClick={() => setSelected([])}>Clear selection</button>
          </div>}
          {loaded && (visible.length ? <><p className="home-result-count" role="status">{visible.length} {visible.length === 1 ? "project" : "projects"}</p>{grid(visible.slice(0, visibleLimit))}{visible.length > visibleLimit && <button className="home-load-more" onClick={() => setVisibleLimit(n => n + 60)}>Show more projects</button>}</> : <div className="home-empty">{page === "trash" ? <Trash2 size={24} aria-hidden="true" /> : <Folder size={24} aria-hidden="true" />}<h2>{page === "trash" ? "Trash is empty" : tab === "favorites" && !query && !technology && !git && !collection ? "No favorites yet" : hasFilters ? "No matching projects" : "Your library is empty"}</h2><p>{page === "trash" ? "Projects moved to Trash can be restored here." : tab === "favorites" && !query && !technology && !git && !collection ? "Use the star on a project to keep it here." : hasFilters ? "Try clearing the filters to see your projects." : "Create a project to start editing and previewing in Runium."}</p>{page === "library" && (hasFilters ? <button className="home-new" onClick={clearFilters}>{tab === "favorites" && !query && !technology && !git && !collection ? "Browse projects" : "Clear filters"}</button> : <button className="home-new" onClick={() => newProject()}>New project</button>)}</div>)}
        </>}
        {page === "overview" && loaded && !projects.some(p => !state.projects[p.id]?.deleted && !state.projects[p.id]?.archived) && <HomeWelcome greeting={homeGreeting(account.account?.displayName ?? profile.displayName, greetingDate, navigator.language)}
          onCreate={() => newProject()} onImport={() => navigate("import")}
          onExample={() => { void addProject(makeProject("Counter example", "counter")); }} />}
        {page === "overview" && loaded && projects.some(p => !state.projects[p.id]?.deleted && !state.projects[p.id]?.archived) && <>
          <HomeDashboardHeader greeting={homeGreeting(account.account?.displayName ?? profile.displayName, greetingDate, navigator.language)} onCreate={() => newProject()} onImport={() => navigate("import")} />
          <div className="home-section-heading">
            <h2>Continue working</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {recent.length > 0 && <button type="button" onClick={() => navigate("library")}>View library</button>}
              <div className="home-view-toggle">
                <button type="button" aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => { setLayout("grid"); setPref("layout", "grid"); }}><Grid2X2 size={16} /></button>
                <button type="button" aria-label="List view" aria-pressed={layout === "list"} onClick={() => { setLayout("list"); setPref("layout", "list"); }}><List size={16} /></button>
              </div>
            </div>
          </div>
          {recent.length ? grid(recent.slice(0, 4)) : <div className="home-empty home-home-empty"><Folder size={24}/><h2>No projects yet</h2><p>Create a project or import existing work to see it here.</p>
            <button type="button" className="home-new" onClick={() => newProject()}>Create your first project</button>
          </div>}
          {overviewFavorites.length > 0 && <>
            <div className="home-section-heading"><h2>Favorites</h2></div>
            {grid(overviewFavorites)}
          </>}
        </>}
        {page === "templates" && <><HomePageHeader page="templates" />
          <label className="home-search home-template-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Search templates" placeholder="Search templates" value={templateSearch} onChange={e => setTemplateSearch(e.target.value)} /></label>
          {templateGroups.filter(group => group.keys.some(key => PRESETS[key] && (PRESETS[key]!.label + " " + (PRESETS[key]!.description ?? "") + " " + group.name).toLowerCase().includes(templateSearch.trim().toLowerCase()))).map(group => <section key={group.name} aria-label={group.name}>
          <h2>{group.name}</h2><div className="home-template-grid">{group.keys.filter(key => PRESETS[key] && (PRESETS[key]!.label + " " + (PRESETS[key]!.description ?? "") + " " + group.name).toLowerCase().includes(templateSearch.trim().toLowerCase())).map(key => {
            const preset = PRESETS[key]!;
            const desc = preset.description || (
              key === "python" ? "Python script environment with main.py and browser execution." :
              key === "vanilla" ? "HTML, CSS, and JavaScript setup with live preview." :
              key === "blank" ? "Minimal empty workspace ready for your own files." :
              `${preset.label} project scaffold with preconfigured entry files.`
            );
            const Icon = key === "python" ? Terminal : key === "reactTypescript" ? Atom :
              key === "typescript" ? FileCode2 : key === "vanilla" || key === "blank" ? Braces :
              group.name === "Websites" ? LayoutTemplate : group.name === "Frameworks" ? Blocks :
              group.name === "Learning and experimentation" ? Palette : Code2;
            return <article key={key} className="home-starter-card">
              <HomeTemplateArtwork preset={preset} icon={<Icon size={20} aria-hidden="true" />} />
              <h3>{preset.label}</h3>
              <p>{desc}</p>
              <div className="home-starter-actions"><button type="button" onClick={() => newProject(key)}>Create project</button>
              <button type="button" aria-expanded={previewTemplate === key} onClick={() => setPreviewTemplate(previewTemplate === key ? null : key)}>{previewTemplate === key ? "Hide preview" : "Preview"}</button></div>
              {previewTemplate === key && <><HomeTemplateArtwork preset={preset} icon={<Icon size={16}/>} expanded/><details open><summary>Starter files</summary>
                {(preset.files ?? [
                  { id: "html", name: "index.html", content: preset.html },
                  { id: "css", name: "styles.css", content: preset.css },
                  { id: "js", name: "script.js", content: preset.js },
                ]).map(file => <details key={file.id}><summary>{file.name}</summary><pre>{file.content || "Empty file"}</pre></details>)}
              </details></>}
              </article>;
          })}</div></section>)}
          <section aria-label="Custom templates"><h2>Custom templates</h2>{!templates.length && <p className="home-muted">Save a project as a template from its Library actions.</p>}<div className="home-template-grid">
          {templates.filter(t => (t.name + " " + t.description).toLowerCase().includes(templateSearch.trim().toLowerCase())).map(t => <article key={t.id} className="home-custom-template">
            <div className="home-custom-template-head"><span className="home-integration-icon"><Files size={19}/></span>
              <ActionMenu label={"Manage template " + t.name} icon={<MoreHorizontal size={18}/>} items={[
                { id: "description", label: "Edit description" }, { id: "rename", label: "Rename" },
                { id: "duplicate", label: "Duplicate" }, { id: "update", label: "Update from project" },
                { id: "delete", label: "Delete", destructive: true },
              ]} onAction={action => void manageTemplate(t.id, action)}/>
            </div>
            <h3>{t.name}</h3><p>{t.description || "Custom template"}</p><small>Personal template</small>
            <div className="home-starter-actions">
              <button onClick={() => void addProject(instantiateProjectFromTemplate(t, t.name + " Project"))}>Use template</button>
              <button aria-expanded={previewTemplate === t.id} onClick={() => setPreviewTemplate(previewTemplate === t.id ? null : t.id)}>{previewTemplate === t.id ? "Hide preview" : "Preview template"}</button>
            </div>
            {updateTemplateId === t.id && <label>Update from project<select aria-label={"Source project for " + t.name} value="" onChange={async e => {
              const id = e.target.value; if (!id) return;
              try { setTemplates(updateCustomTemplateProject(t.id, await loadLibraryProject(id))); setUpdateTemplateId(null); setNotice("Template updated."); } catch { setError("Could not load source project."); }
            }}><option value="">Choose project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
            {previewTemplate === t.id && <section aria-label={"Preview of " + t.name}>{t.project.files.map(f => <details key={f.id}><summary>{f.name}</summary><pre>{f.content.startsWith("data:") ? "Binary asset" : f.content}</pre></details>)}</section>}
          </article>)}</div></section>
          <div className="home-folder-tools"><button onClick={() => chooseFile("templates")}>Import templates</button><button disabled={!templates.length} onClick={() => downloadJson("runium-templates.json", JSON.parse(serializeCustomTemplates(templates)))}>Export templates</button></div></>}
        {page === "import" && <><HomePageHeader page="import" />{busy && <div className="home-import-progress" role="status"><RuniumSpinner label="Import in progress…" />{importController && <button type="button" onClick={() => importController.abort()}>Cancel import</button>}</div>}<section className="home-import-section"><h2>Source control</h2><div className="home-import-grid">
          <button type="button" className="home-import-row" onClick={() => navigate("github")}>
            <span className="home-import-icon"><GithubMark size={18} /></span>
            <span className="home-import-text"><strong>GitHub repository</strong><small>Clone a public or private repository with optional branch selection.</small></span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          </div></section><section className="home-import-section"><h2>From your device</h2><div className="home-import-grid">
          <button type="button" className="home-import-row" disabled={busy} onClick={() => chooseFile("folder")}>
            <span className="home-import-icon"><FolderPlus size={18} aria-hidden="true" /></span>
            <span className="home-import-text"><strong>Local folder</strong><small>Import an entire project directory from your device.</small></span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="home-import-row" disabled={busy} onClick={() => chooseFile("zip")}>
            <span className="home-import-icon"><FileArchive size={18} aria-hidden="true" /></span>
            <span className="home-import-text"><strong>ZIP archive</strong><small>Extract source files from a compressed ZIP archive.</small></span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="home-import-row" disabled={busy} onClick={() => chooseFile("backup")}>
            <span className="home-import-icon"><Archive size={18} aria-hidden="true" /></span>
            <span className="home-import-text"><strong>Project backup</strong><small>Restore a Runium workspace or project backup file.</small></span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="home-import-row" disabled={busy} onClick={() => chooseFile("files")}>
            <span className="home-import-icon"><FilePlus size={18} aria-hidden="true" /></span>
            <span className="home-import-text"><strong>Individual files</strong><small>Select one or more source files from your device.</small></span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div></section></>}
        {page === "github" && <div className="home-template-grid home-github-page"><article><GithubMark size={23} /><h1>Import from GitHub</h1><p>Choose a connected repository or paste a public GitHub URL.</p>
          <GitHubAccountPanel/>
          <GitHubRepositoryBrowser busy={busy} onImport={repository => void importGitHub(repository)}/>
          <form onSubmit={event => { event.preventDefault(); void importGitHub(gitUrl); }}>
            <label>Repository URL<input type="text" required value={gitUrl} onChange={e => { setGitUrl(e.target.value); setGitBranches([]); setGitBranch(""); }} placeholder="https://github.com/owner/repo" /></label>
            <button disabled={busy || !gitUrl.trim()} type="button" onClick={async () => {
              setBusy(true); setBranchLoading(true); setError("");
              try { const parsed = parseGitHubImport(gitUrl); const result = await githubClient(gitToken).branches(parsed.repository); setGitBranches(result.branches); setGitBranch(parsed.ref ?? result.defaultBranch); }
              catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load GitHub branches."); }
              finally { setBusy(false); setBranchLoading(false); }
            }}>{branchLoading ? "Loading branches…" : "Load branches"}</button>
            {gitBranches.length > 0 && <label>Branch<select aria-label="GitHub branch" value={gitBranch} onChange={e => setGitBranch(e.target.value)}>{[...new Set([gitBranch, ...gitBranches])].map(branch => <option key={branch}>{branch}</option>)}</select></label>}
            <details><summary>Advanced import options</summary>
              <label>Repository paths to import (optional)<textarea value={gitScope} onChange={e => setGitScope(e.target.value)} placeholder={"packages/my-tool\nshared/components"} rows={3} />
                <small>One path per line. Imports matching files and ancestor configuration. Other dependencies are excluded. Scoped imports have no Git history.</small>
              </label>
              <label className="home-github-history"><input type="checkbox" checked={gitFullHistory} onChange={e => setGitFullHistory(e.target.checked)} /> Import full history, branches and tags <small>Off imports the latest snapshot for a faster clone.</small></label>
            </details>
            <button disabled={busy || !gitUrl.trim()} type="submit">{busy ? "Importing repository…" : "Import repository"}</button>
            {gitController && <button type="button" onClick={() => gitController.abort()}>Cancel import</button>}
          </form></article></div>}
        {page === "development" && <DevelopmentCoordination projects={projects.filter(project => !state.projects[project.id]?.deleted).map(({ id, name, github }) => ({ id, name, repository: github?.repository }))} />}
        {page === "integrations" && <IntegrationsPage onNavigate={navigate} />}
        {page === "settings" && <SettingsPage
          tab={settingsTab}
          focusSetting={focusSetting}
          profile={profile}
          onUpdateProfile={updateProfile}
          onSignInAccount={() => setAccountDialog(true)}
          themePrefs={themePrefs}
          onUpdateTheme={updateTheme}
          storage={storage}
          persisted={persisted}
          projectCount={projects.length}
          onBackup={async () => {
            try { downloadJson("runium-workspace.json", createWorkspaceBackup(await loadSandboxProjects() ?? [], readLibraryState(localStorage))); }
            catch { setError("Could not create workspace backup."); }
          }}
          onRestore={() => chooseFile("backup")}
          onRequestPersist={async () => {
            try { const granted = await navigator.storage?.persist?.(); setPersisted(granted ?? null); setNotice(granted ? "Persistent storage is enabled." : "Persistent storage was not granted."); }
            catch { setError("Could not request persistent storage."); }
          }}
          onOpenIntegrations={() => navigate("integrations")}
        />}
        <input hidden type="file" accept="image/*" ref={thumbnailInput} onChange={async e => {
          const file = e.target.files?.[0]; e.currentTarget.value = ""; if (!file) return;
          try {
            const bitmap = await createImageBitmap(file);
            const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360;
            const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas unavailable.");
            const scale = Math.max(640 / bitmap.width, 360 / bitmap.height);
            ctx.drawImage(bitmap, (640 - bitmap.width * scale) / 2, (360 - bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
            bitmap.close();
            const thumbnail = canvas.toDataURL("image/jpeg", 0.75);
            await updateProjectThumbnail(thumbnailProject.current, () => undefined);
            patch(thumbnailProject.current, { thumbnail });
            refreshThumbnail(thumbnailProject.current);
          } catch { setError("Could not read this image."); }
        }} />
        <input hidden type="file" ref={fileRef} onChange={e => void importFiles(Array.from(e.target.files ?? []))} />
      </div>
    </div>
    {details && <dialog ref={detailsRef} aria-labelledby="home-details-title" className="home-dialog" onCancel={() => setDetails(null)}>
      <form onSubmit={async e => {
        e.preventDefault(); const data = new FormData(e.currentTarget);
        const name = String(data.get("name")).trim(); if (!name) return;
        const folder = String(data.get("collection")).trim();
        if (await save(projects.map(p => p.id === details.id ? { ...p, name } : p))) {
          const previous = state.projects[details.id] ?? emptyMetadata();
          updateState({ ...state, collections: folder ? [...new Set([...state.collections, folder])].sort() : state.collections,
            projects: { ...state.projects, [details.id]: { ...previous, description: String(data.get("description")), tags: String(data.get("tags")).split(",").map(t => t.trim()).filter(Boolean), collection: folder, modified: Date.now() } } });
          setDetails(null);
        }
      }}>
        <div className="home-dialog-heading"><h2 id="home-details-title">Project details</h2><button type="button" aria-label="Close" onClick={() => setDetails(null)}><X size={18} /></button></div>
        <label>Name<input name="name" defaultValue={details.name} required /></label>
        <label>Description<input name="description" defaultValue={state.projects[details.id]?.description ?? ""} /></label>
        <label>Tags<input name="tags" defaultValue={state.projects[details.id]?.tags.join(", ") ?? ""} /></label>
        <label>Collection<input name="collection" defaultValue={state.projects[details.id]?.collection ?? ""} /></label>
        <button className="home-new" type="submit">Save details</button>
      </form>
    </dialog>}
    {newDialog && <dialog ref={dialogRef} aria-labelledby="home-new-title" className="home-dialog" onCancel={() => setNewDialog(false)} onClose={() => setNewDialog(false)}>
      <form onSubmit={e => { e.preventDefault(); if (newName.trim()) void addProject(makeProject(newName.trim(), selectedPreset)); }}>
        <div className="home-dialog-heading"><h2 id="home-new-title">New project</h2><button type="button" className="home-icon-button" aria-label="Close" onClick={() => setNewDialog(false)}><X size={18} /></button></div>
        <label>Project name<input autoFocus value={newName} onChange={e => setNewName(e.target.value)} required /></label>
        <label>Starting template<select value={selectedPreset} onChange={e => setSelectedPreset(e.target.value)}>{presets.map(k => <option key={k} value={k}>{PRESETS[k]!.label}</option>)}</select></label>
        <p className="home-preset-hint">{PRESETS[selectedPreset]?.description || (selectedPreset === "vanilla" ? "A working HTML, CSS and JavaScript starter. No setup required." : selectedPreset === "blank" ? "Start with empty web files." : "Create a local project using this starter.")}</p>
        <button className="home-new" type="submit">Create project</button>
      </form>
    </dialog>}
  </section>;
}
