import { encodeStudioShare } from "../../runtime/codeStudioShare";
import { nextProjectCopyName } from "../../runtime/projectCopyName";
import { getGitHubPagesStatus, listGitHubRepositories, loadProjectPublicationHistory, publishProjectToGitHubPages, recordProjectPublication, type GitHubPagesStatus, type GitHubRepoSummary, type PublishResult, type StudioPublicationRecord } from "../../runtime/codeStudioPublish";
import { createTemplateFromProject } from "../../runtime/codeStudioTemplates";
import { createWebsiteSitemap } from "../../runtime/websiteSitemap";
import { RuniumSelect } from "./RuniumSelect";
import { DevViewIcon } from "../DevViewIcon";
import { preloadVibeWorkspace } from "./codeStudioViewLoaders";
import { studioAlert, studioConfirm, studioPrompt } from "./RuniumDialog";
"use client";
import React from "react";
import { AlignLeft, Archive, Bug, Check, Clipboard, CloudUpload, Code, Code2, Copy, Download, FilePlus2, FolderOpen, History, Info, Menu, Monitor, MoreHorizontal, PanelLeft, Pencil, Play, Plus, Save, Settings, Share2, Smartphone, Sparkles, PenTool, Square, SquareCode, Tablet, Trash2 } from "lucide-react";
import { DEVELOPMENT_VIEWS, loadViewPreferences, saveViewPreferences, type DevViewId, type DeveloperViewPreferences } from "../../runtime/localProfile";
import { ToolbarIconButton } from "./StudioToolbar";
import { FeedbackDialog } from "../FeedbackDialog";
import { buildIdentityText } from "../../runtime/buildIdentity";
import { makeProject } from "./codePlaygroundHelpers";
import { saveSandboxProjects } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PRESETS } from "./codePlaygroundHelpers";
import { downloadFile, downloadArchive } from "./codeStudioDownloads";
import { createCodeStudioArtifact } from "./codeStudioArtifact";
import { buildPlaygroundExport } from "./playgroundExport";
import { browserPathForRoute } from "../../utils/courseRouting";
import { importPlayground } from "./playgroundImport";
import { AgentCollaborationControl } from "./AgentCollaborationControl";

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;
interface Props {
  onWorkflows: () => void;
  onGuide: () => void;
  saveLabel: string;
  onBackupWorkspace: () => void; onImportWorkspace: () => void;
  ensureProjectSource?: () => Promise<unknown>;
  defaultSimple: boolean; setDefaultSimple: Setter<boolean>;
  advancedOnSmallScreens: boolean; setAdvancedOnSmallScreens: Setter<boolean>;
  phoneViewport: boolean;
  playgroundMode: boolean; setPlaygroundMode: Setter<boolean>;
  vibeMode: boolean; setVibeMode: Setter<boolean>;
  visualAvailable?: boolean; visualMode?: boolean; onVisual?: () => void;
  setShowStartScreen: Setter<boolean>; playgroundImportRef: React.RefObject<HTMLInputElement | null>;
  openProjectCopy: (project: SandboxProject) => void; setLectureDemoStatus: Setter<string>;
  openWorkbenchPanel: (type: string, projectId?: string) => void; activeProject: SandboxProject;
  projects: SandboxProject[]; setProjects: Setter<SandboxProject[]>; setActiveProjectId: Setter<string>; setActiveFileId: Setter<string>;
  setShowProjectMenu: Setter<boolean>; showProjectMenu: boolean;
  publishDemoRef: React.RefObject<(() => Promise<unknown>) | null>;
  showCapabilities: boolean; setShowCapabilities: Setter<boolean>; requestFormat: () => void; formatStatus: string;
  activeFile: SandboxProject["files"][number]; saveNow: () => Promise<unknown>;
  setShared: Setter<boolean>; shared: boolean; triggerRun: () => void;
  loadProjectTemplate: (key: string) => void; embedView: "split" | "editor" | "results"; setEmbedView: Setter<any>;
  embedReadOnly: boolean; setEmbedReadOnly: Setter<boolean>; embedSaveWork: boolean; setEmbedSaveWork: Setter<boolean>;
  setShowCompiledSource: Setter<boolean>; saveAsTemplate: () => void; updateProject: (fn: (p: SandboxProject) => SandboxProject) => void;
  autoSave: boolean; formatOnSave: boolean; setFormatOnSave: Setter<boolean>; formatOnPaste: boolean; setFormatOnPaste: Setter<boolean>;
  autoRun: boolean; setAutoRun: Setter<boolean>; debounceMs: number; setDebounceMs: Setter<number>;
  files: SandboxProject["files"]; setShowHistory: Setter<boolean>; showHistory: boolean;
  snapshots: import("./codePlaygroundStorage").SandboxSnapshot[];
  saveSnapshot: () => Promise<unknown>; setSaveState: Setter<any>; deletedProjects: SandboxProject[]; setDeletedProjects: Setter<SandboxProject[]>;
  setRunProject: Setter<SandboxProject | null>; setPreviewStopped: (value: boolean) => void; setRunKey: Setter<number>;
  setCompareSnapshotId: Setter<string | null>; compareSnapshotId: string | null;
  restoreSnapshot: (snapshot: import("./codePlaygroundStorage").SandboxSnapshot) => void;
  comparisonSnapshot: import("./codePlaygroundStorage").SandboxSnapshot | undefined;
  snapshotDiff: { name: string; kind: string }[];
}
export function CodeStudioProjectControls(props: Props) {
  const [testFile, setTestFile] = React.useState("");
  const [embedFile, setEmbedFile] = React.useState("");
  const [embedTheme, setEmbedTheme] = React.useState("dark");
  const [embedAutoRun, setEmbedAutoRun] = React.useState(false);
  const { onBackupWorkspace, onImportWorkspace, defaultSimple, setDefaultSimple, playgroundMode, setPlaygroundMode, vibeMode, setVibeMode, setShowStartScreen, playgroundImportRef, openProjectCopy, setLectureDemoStatus,
    openWorkbenchPanel, activeProject, projects, setProjects, setActiveProjectId, setActiveFileId, setShowProjectMenu,
    showProjectMenu, publishDemoRef, showCapabilities, setShowCapabilities, requestFormat,
    formatStatus, activeFile, saveNow,
    setShared, shared, triggerRun, loadProjectTemplate, embedView, setEmbedView, embedReadOnly, setEmbedReadOnly,
    embedSaveWork, setEmbedSaveWork, setShowCompiledSource, saveAsTemplate, updateProject,
    formatOnSave, setFormatOnSave, formatOnPaste, setFormatOnPaste, autoRun, setAutoRun, debounceMs, setDebounceMs, files, setShowHistory, showHistory,
    snapshots, saveSnapshot, setSaveState, deletedProjects, setDeletedProjects, setRunProject, setPreviewStopped,
    setRunKey, setCompareSnapshotId, compareSnapshotId, restoreSnapshot, comparisonSnapshot, snapshotDiff } = props;
  const [showPublish, setShowPublish] = React.useState(false);
  const [sourceLoading, setSourceLoading] = React.useState(false);
  const [sourceError, setSourceError] = React.useState("");
  const [pubRepo, setPubRepo] = React.useState("");
  const [pubBranch, setPubBranch] = React.useState("gh-pages");
  const [pubToken, setPubToken] = React.useState("");
  const [pubConfirm, setPubConfirm] = React.useState(false);
  const [pubLegacyAdopt, setPubLegacyAdopt] = React.useState(false);
  const [pubBusy, setPubBusy] = React.useState(false);
  const [pubError, setPubError] = React.useState("");
  const [pubResult, setPubResult] = React.useState<PublishResult | null>(null);
  const [pubRepos, setPubRepos] = React.useState<GitHubRepoSummary[]>([]);
  const [pubReposBusy, setPubReposBusy] = React.useState(false);
  const [pubPagesStatus, setPubPagesStatus] = React.useState<GitHubPagesStatus | null>(null);
  const [pubHistory, setPubHistory] = React.useState<StudioPublicationRecord[]>(() => loadProjectPublicationHistory(activeProject.id));
  const [pubStatusBusy, setPubStatusBusy] = React.useState(false);
  const projectTrigger = React.useRef<HTMLButtonElement>(null);
  const publishTrigger = React.useRef<HTMLButtonElement>(null);
  const projectPanel = React.useRef<HTMLElement>(null);
  const publishPanel = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    if (showProjectMenu) projectPanel.current?.querySelector<HTMLElement>("summary, button:not(:disabled)")?.focus();
    if (showPublish) publishPanel.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, [showProjectMenu, showPublish]);
  React.useEffect(() => {
    if (!showProjectMenu && !showPublish) return;
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (target instanceof Element && target.closest(".runium-select-listbox, .runium-dialog-backdrop")) return;
      if (projectPanel.current?.contains(target) || projectTrigger.current?.contains(target) ||
        publishPanel.current?.contains(target) || publishTrigger.current?.contains(target)) return;
      setShowProjectMenu(false);
      setShowPublish(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [showProjectMenu, showPublish, setShowProjectMenu]);
  const [viewPrefs, setViewPrefs] = React.useState<DeveloperViewPreferences>(loadViewPreferences);
  const availableViews = DEVELOPMENT_VIEWS.filter(view => {
    if (view.id === "visual") return props.visualAvailable;
    if (view.id === "advanced") return !props.phoneViewport || props.advancedOnSmallScreens;
    return true;
  });
  const visibleViews = availableViews.filter(view => viewPrefs.visibleViews.includes(view.id));
  const displayedViews = visibleViews.length ? visibleViews : availableViews.filter(view => view.id === "simple");
  const [viewMenuOpen, setViewMenuOpen] = React.useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = React.useState(false);
  const mobileActionsRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!mobileActionsOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!mobileActionsRef.current?.contains(event.target as Node)) setMobileActionsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileActionsOpen(false);
        mobileActionsRef.current?.querySelector<HTMLButtonElement>(".rn-mobile-actions-trigger")?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [mobileActionsOpen]);
  const viewMenuRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!viewMenuOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!viewMenuRef.current?.contains(event.target as Node)) setViewMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewMenuOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [viewMenuOpen]);
  const toggleVisibleView = (id: DevViewId) => {
    const shown = displayedViews.some(view => view.id === id);
    if (shown && displayedViews.length <= 1) return;
    const visibleViews = shown ? viewPrefs.visibleViews.filter(v => v !== id) : [...viewPrefs.visibleViews, id];
    const next = saveViewPreferences({ visibleViews, defaultView: viewPrefs.defaultView });
    setViewPrefs(next);
    const active: DevViewId = props.visualMode ? "visual" : vibeMode ? "vibe" : playgroundMode ? "simple" : "advanced";
    if (!next.visibleViews.includes(active)) {
      const fallback = availableViews.find(view => next.visibleViews.includes(view.id))?.id;
      if (fallback === "visual") props.onVisual?.();
      else if (fallback === "vibe") setVibeMode(true);
      else { setVibeMode(false); setPlaygroundMode(fallback === "simple"); }
    }
  };
  React.useEffect(() => { setPubConfirm(false); setPubResult(null); setPubHistory(loadProjectPublicationHistory(activeProject.id)); }, [activeProject]);
  const shareSnapshot = async () => {
    let encoded: string;
    try {
      encoded = encodeStudioShare({ version: 1, project: activeProject });
    } catch (error) {
      setShowProjectMenu(true);
      setLectureDemoStatus(error instanceof Error
        ? `${error.message} Use Project Options → Download Project ZIP for a portable copy.`
        : "Could not create a snapshot link. Use Download Project ZIP in Project Options.");
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#code=${encoded}`);
      setShared(true);
      setLectureDemoStatus("Snapshot link copied. Later edits will not update this link.");
      setTimeout(() => setShared(false), 1500);
    } catch {
      setShowProjectMenu(true);
      setLectureDemoStatus("Clipboard unavailable. Use Download Project ZIP in Project Options to share a copy.");
    }
  };
  return <div className="rn-project-chrome" data-save-state={props.saveLabel === "Saved locally" ? "saved" : props.saveLabel === "Saving…" ? "saving" : "unavailable"} onKeyDown={event => {
    if (event.key !== "Escape") return;
    if (showProjectMenu) { setShowProjectMenu(false); projectTrigger.current?.focus(); }
    if (showPublish) { setShowPublish(false); publishTrigger.current?.focus(); }
  }}>
      <div className="cp-toolbar rn-project-header">
        <div className="cp-toolbar-group rn-project-identity">
          <input ref={playgroundImportRef} hidden type="file" accept=".html,.htm,.zip" onChange={event => {
            const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
            if (file) {
              setShowProjectMenu(false);
              void (async () => {
                try { openProjectCopy(await importPlayground(file)); }
                catch (error) {
                  if (!/\.zip$/i.test(file.name) || !(error instanceof Error) || !/limit/i.test(error.message)) throw error;
                  const consent = await studioConfirm("Standard import exceeds its limits. Try source-only import? Dependencies, generated files and binary assets will be omitted.", "Import source only");
                  if (consent) openProjectCopy(await importPlayground(file, "source"));
                }
              })().catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Import failed."));
            }
          }} />
          <a className="rn-studio-brand" href="#/home/overview" title="Runium Home">Runium</a>
          <div className="rn-project-control" title={activeProject.name}>
          <RuniumSelect value={activeProject.id} onChange={e => { setActiveProjectId(e.target.value); const project = projects.find(item => item.id === e.target.value); if (project?.files[0]) setActiveFileId(project.files[0].id); }} aria-label="Select project">
            {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
          </RuniumSelect>
          <button ref={projectTrigger} type="button" onClick={() => { setShowPublish(false); setShowProjectMenu(m => !m); }} className="cp-btn" aria-expanded={showProjectMenu} aria-controls="runium-project-options" aria-label="Project Options">
            <MoreHorizontal className="rn-project-options-desktop" size={16} /><FolderOpen className="rn-project-options-mobile" size={17} />
          </button>
          </div>
        </div>

          <div className="rn-project-navigation">
            <div className="cp-segmented rn-mode-switch" data-allow-small-advanced={props.advancedOnSmallScreens} data-active-view={props.visualMode ? "visual" : vibeMode ? "vibe" : playgroundMode ? "simple" : "advanced"} role="group" aria-label="Workspace mode">
              {displayedViews.map(({ id, label }) => {
                const active = id === "visual" ? !!props.visualMode : id === "vibe" ? vibeMode && !props.visualMode : id === "simple" ? playgroundMode && !vibeMode && !props.visualMode : !playgroundMode && !vibeMode && !props.visualMode;
                const open = () => {
                  if (id === "visual") props.onVisual?.();
                  else if (id === "vibe") setVibeMode(true);
                  else { setVibeMode(false); setPlaygroundMode(id === "simple"); }
                };
                return <button key={id} type="button" data-view={id} aria-label={label} title={label} className={active ? "is-active" : ""} aria-pressed={active} onPointerEnter={id === "vibe" ? preloadVibeWorkspace : undefined} onFocus={id === "vibe" ? preloadVibeWorkspace : undefined} onClick={open}><DevViewIcon view={id} /><span>{label}</span></button>;
              })}
              <div className="rn-view-menu-wrap" ref={viewMenuRef}>
                <button type="button" className="rn-view-menu-trigger" aria-label="Customize visible views" title="Customize visible views" aria-expanded={viewMenuOpen} onClick={() => setViewMenuOpen(v => !v)}>
                  <Menu size={14} aria-hidden="true" />
                </button>
                {viewMenuOpen && (
                  <div className="rn-toolbar-popover rn-view-menu" role="menu" aria-label="Visible workspace views">
                    {availableViews.map(({ id, label }) => {
                      const shown = displayedViews.some(view => view.id === id);
                      const isOnly = shown && displayedViews.length <= 1;
                      return (
                        <button key={id} type="button" role="menuitemcheckbox" aria-checked={shown} disabled={isOnly} onClick={() => toggleVisibleView(id)}>
                          <span className="rn-view-check" aria-hidden="true">{shown ? <Check size={13} /> : null}</span>
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        <div className="cp-toolbar-group rn-project-actions">
          {props.saveLabel !== "Saved locally" && <span role="status" className={`rn-save-state ${props.saveLabel === "Saving…" ? "is-saving" : "rn-save-error"}`}>{props.saveLabel}</span>}
          {props.saveLabel === "Save failed" && <button type="button" className="rn-toolbar-icon" onClick={() => { void saveNow(); }}>Retry</button>}
          {props.saveLabel === "Conflict detected" && <button type="button" className="rn-toolbar-icon" onClick={() => document.getElementById("runium-save-conflict")?.focus()}>Review</button>}
          <div ref={mobileActionsRef} className="rn-mobile-actions">
            <button type="button" className="rn-mobile-actions-trigger" aria-label="More workspace actions" aria-expanded={mobileActionsOpen} onClick={() => setMobileActionsOpen(value => !value)}><MoreHorizontal size={19} /></button>
            <div className="rn-secondary-actions" data-mobile-open={mobileActionsOpen} onClick={() => setMobileActionsOpen(false)}>
          {!vibeMode && <AgentCollaborationControl projectId={activeProject.id}/>}
          <ToolbarIconButton label="Project settings" className="rn-toolbar-icon" onClick={() => window.dispatchEvent(new Event("lycium-project-settings-open"))}><Settings size={16}/><span className="rn-mobile-action-label">Project settings</span></ToolbarIconButton>
          <button ref={publishTrigger} type="button" aria-label="Publish" title="Publish" aria-expanded={showPublish} onClick={() => { setShowProjectMenu(false); setShowPublish(v => !v); }} className="rn-toolbar-icon"><CloudUpload size={16}/><span className="rn-mobile-action-label">Publish</span></button>
          <ToolbarIconButton label="Share" className="rn-toolbar-icon" onClick={() => { void shareSnapshot(); }}><Share2 size={16}/><span className="rn-mobile-action-label">Share</span></ToolbarIconButton>
          <div className="rn-feedback-tool"><FeedbackDialog iconOnly /></div>
            </div>
          </div>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary rn-run-button" title="Run or refresh preview">
            <Play size={15} />Run
          </button>
        </div>
      </div>

      {showPublish && (
        <section ref={publishPanel} className="rn-project-popover rn-publish-popover" aria-label="Publish to GitHub Pages">
          <strong>Publish to GitHub Pages</strong>
          <small>Publishes compiled static HTML artifacts atomically. Credentials are kept in memory only.</small>
          <label>Repository (owner/repo) <input aria-label="GitHub repository (owner/repo)" placeholder="owner/repo" value={pubRepo} onChange={e => { setPubRepo(e.target.value); setPubConfirm(false); setPubResult(null); setPubPagesStatus(null); }} /></label>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button type="button" className="cp-btn" disabled={pubReposBusy || !pubToken.trim()} onClick={async () => {
              setPubReposBusy(true); setPubError("");
              try {
                const repos = await listGitHubRepositories(pubToken);
                setPubRepos(repos.filter(r => r.canPush));
              } catch (err) {
                setPubError(err instanceof Error ? err.message : "Could not list repositories.");
              } finally {
                setPubReposBusy(false);
              }
            }}>{pubReposBusy ? "Loading…" : "Load repositories"}</button>
            <button type="button" className="cp-btn" disabled={pubStatusBusy || !pubToken.trim() || !pubRepo.includes("/")} onClick={async () => {
              const [owner = "", repo = ""] = pubRepo.trim().split("/");
              setPubStatusBusy(true); setPubError("");
              try {
                setPubPagesStatus(await getGitHubPagesStatus({ owner, repo, token: pubToken }));
              } catch (err) {
                setPubError(err instanceof Error ? err.message : "Could not check Pages status.");
              } finally {
                setPubStatusBusy(false);
              }
            }}>{pubStatusBusy ? "Checking…" : "Check Pages status"}</button>
          </div>
          {pubRepos.length > 0 && (
            <label>Select repository <RuniumSelect aria-label="Discovered GitHub repositories" value={pubRepo} onChange={e => { setPubRepo(e.target.value); setPubConfirm(false); setPubResult(null); setPubPagesStatus(null); }}>
              <option value="">Choose a repository…</option>
              {pubRepos.map(r => <option key={r.fullName} value={r.fullName}>{r.fullName}{r.private ? " (private)" : ""}</option>)}
            </RuniumSelect></label>
          )}
          {pubPagesStatus && (
            <p role="status" style={{ margin: 0 }}>
              {pubPagesStatus.configured
                ? <>Pages: <strong>{pubPagesStatus.status ?? "configured"}</strong> ({pubPagesStatus.branch ?? "unknown"}{pubPagesStatus.path ?? ""}) {pubPagesStatus.url && <a href={pubPagesStatus.url} target="_blank" rel="noreferrer">{pubPagesStatus.url}</a>}{pubPagesStatus.latestBuild && <> · latest build {pubPagesStatus.latestBuild.status ?? "unknown"} for commit {pubPagesStatus.latestBuild.commit?.slice(0, 7) ?? "unknown"}</>}</>
                : "Pages is not yet configured for this repository."}
            </p>
          )}
          <label>Publishing branch <input aria-label="Publishing branch" value={pubBranch} onChange={e => { setPubBranch(e.target.value); setPubConfirm(false); setPubResult(null); }} /></label>
          <label>GitHub token <input type="password" aria-label="GitHub token" placeholder="ghp_..." value={pubToken} onChange={e => setPubToken(e.target.value)} /></label>
          <label><input type="checkbox" checked={pubConfirm} onChange={e => setPubConfirm(e.target.checked)} /> Confirm public GitHub Pages deployment</label>
          <label><input type="checkbox" checked={pubLegacyAdopt} onChange={e => { setPubLegacyAdopt(e.target.checked); setPubConfirm(false); }} /> Adopt a legacy Runium deployment without a project ID (only if this project owns it)</label>
          {pubError && <p role="alert" style={{ color: "#ffd6d6", margin: 0 }}>{pubError}</p>}
          {pubResult && (
            <p role="status" style={{ margin: 0 }}>
              {pubPagesStatus?.latestBuild?.commit === pubResult.commitSha && pubPagesStatus.latestBuild.status === "built"
                ? <>GitHub Pages reports this commit built: <a href={pubResult.url} target="_blank" rel="noreferrer">{pubResult.url}</a> ({pubResult.commitSha.slice(0, 7)})</>
                : pubPagesStatus?.latestBuild?.commit === pubResult.commitSha && pubPagesStatus.latestBuild.errorMessage
                  ? <>GitHub Pages reported a build issue for {pubResult.commitSha.slice(0, 7)}: {pubPagesStatus.latestBuild.errorMessage}</>
                  : <>Commit sent. Hosting not verified: <a href={pubResult.url} target="_blank" rel="noreferrer">{pubResult.url}</a> ({pubResult.commitSha.slice(0, 7)}). Check Pages status for provider confirmation.</>}
              <br /><small>Source {pubResult.sourceRevisionId.slice(0, 12)} · build {pubResult.buildId.slice(0, 12)} · deployment {pubResult.deploymentId.slice(0, 12)} · {pubResult.artifacts.length} hashed artifacts</small>
            </p>
          )}
          {pubHistory.length > 0 && <details><summary>Runium publication history ({pubHistory.length})</summary><ul>{pubHistory.slice(0, 10).map(record => <li key={record.id}>{new Date(record.submittedAt).toLocaleString()} · {record.owner}/{record.repo}@{record.branch} · {record.commitSha.slice(0, 7)} · {record.providerStatus ?? "provider status unverified"}{record.providerReportedUrl && <> · <a href={record.providerReportedUrl} target="_blank" rel="noreferrer">provider URL</a></>}</li>)}</ul></details>}
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="button" className="cp-btn cp-btn-primary" disabled={pubBusy || !pubConfirm} onClick={async () => {
              const [owner = "", repo = ""] = pubRepo.trim().split("/");
              setPubBusy(true); setPubError(""); setPubResult(null);
              try {
                const res = await publishProjectToGitHubPages(activeProject, { owner, repo, branch: pubBranch, token: pubToken, allowLegacyAdoption: pubLegacyAdopt });
                setPubResult(res);
                let provider: GitHubPagesStatus | null = null;
                try { provider = await getGitHubPagesStatus({ owner, repo, token: pubToken }); setPubPagesStatus(provider); }
                catch { setPubPagesStatus(null); }
                const providerBuild = provider?.latestBuild;
                recordProjectPublication({
                  projectId: activeProject.id, projectName: activeProject.name, owner, repo, branch: res.branch, commitSha: res.commitSha,
                  deploymentId: res.deploymentId, sourceRevisionId: res.sourceRevisionId, buildId: res.buildId, artifactHashes: res.artifacts,
                  submittedAt: res.publishedAt,
                  providerStatus: providerBuild?.commit === res.commitSha ? providerBuild.status : null,
                  providerCommit: providerBuild?.commit ?? null,
                  providerReportedUrl: providerBuild?.commit === res.commitSha && providerBuild.status === "built" ? provider?.url ?? null : null,
                });
                setPubHistory(loadProjectPublicationHistory(activeProject.id));
              } catch (err) {
                setPubError(err instanceof Error ? err.message : "Publish failed.");
              } finally {
                setPubBusy(false);
              }
            }}>{pubBusy ? "Publishing…" : "Publish site"}</button>
            <button type="button" className="cp-btn" onClick={() => setShowPublish(false)}>Close</button>
          </div>
        </section>
      )}
      {showProjectMenu && (
        <section ref={projectPanel} id="runium-project-options" className="rn-project-popover rn-project-options-popover" aria-label="Project options"
          onClickCapture={event => {
            const button = (event.target as Element).closest<HTMLButtonElement>("button");
            if (!button?.closest("[data-source-required]") || !props.ensureProjectSource) return;
            event.preventDefault(); event.stopPropagation();
            if (sourceLoading) return;
            setSourceLoading(true); setSourceError("");
            void props.ensureProjectSource().then(() => {
              setSourceLoading(false);
              requestAnimationFrame(() => { if (button.isConnected) button.click(); });
            }).catch(error => { setSourceLoading(false); setSourceError(error instanceof Error ? error.message : "Could not load project."); });
          }}>
          {sourceLoading && <p role="status">Loading project source…</p>}
          {sourceError && <p role="alert">{sourceError}</p>}
          <div className="rn-project-menu-groups">
            <section className="rn-project-menu-group" aria-label="Project library">
              <a className="rn-project-menu-item" href="#/home/library" onClick={() => setShowProjectMenu(false)}><FolderOpen/>Open Library</a>
            </section>
            <section className="rn-project-menu-group" aria-label="Creation">
              <details className="rn-project-submenu"><summary><FilePlus2/>New project<span className="rn-menu-chevron">›</span></summary><div className="rn-project-submenu-content">
                <button type="button" className="rn-project-menu-item" onClick={async () => { const name = (await studioPrompt("New project name:", `Project ${projects.length + 1}`))?.trim(); if (!name) return; const project = makeProject(name, "vanilla"); setProjects(items => [...items, project]); setActiveProjectId(project.id); setActiveFileId(project.files[0].id); setShowProjectMenu(false); }}>Web project</button>
                <button type="button" className="rn-project-menu-item" onClick={async () => { const name = (await studioPrompt("New Python project name:", `Python project ${projects.length + 1}`))?.trim(); if (!name) return; const project = makeProject(name, "python"); setProjects(items => [...items, project]); setActiveProjectId(project.id); setActiveFileId(project.files[0].id); setShowProjectMenu(false); setPlaygroundMode(false); window.setTimeout(() => openWorkbenchPanel("python", project.id), 100); }}>Python project</button>
              </div></details>
              <details className="rn-project-submenu"><summary><Archive/>Templates<span className="rn-menu-chevron">›</span></summary><div className="rn-project-submenu-content">
                <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); setShowStartScreen(true); }}>Browse templates</button>
                <RuniumSelect aria-label="Create from template" onChange={event => { loadProjectTemplate(event.currentTarget.value); requestAnimationFrame(() => projectTrigger.current?.focus()); }} defaultValue=""><option value="" disabled>Create from template…</option>{Object.entries(PRESETS).map(([key, preset]) => <option key={key} value={key}>{preset.label}</option>)}</RuniumSelect>
                <button data-source-required type="button" className="rn-project-menu-item" onClick={() => { createTemplateFromProject(activeProject, activeProject.name); setLectureDemoStatus("Saved as custom template."); setShowProjectMenu(false); }}>Save current project as template</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); void saveAsTemplate(); }}>Save named workspace template</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { window.location.assign(browserPathForRoute("/projects")); }}>Manage custom templates</button>
              </div></details>
              <button type="button" className="rn-project-menu-item" onClick={() => playgroundImportRef.current?.click()}><FolderOpen/>Import project</button>
            </section>
            <section data-source-required className="rn-project-menu-group" aria-label="Project management">
              <button type="button" className="rn-project-menu-item" onClick={async () => { const name = (await studioPrompt("Enter a new name for this project:", activeProject.name, "Rename project"))?.trim(); if (name) updateProject(project => ({ ...project, name })); }}><Pencil/>Rename project</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { const id = crypto.randomUUID(); setProjects(p => [...p, { ...activeProject, id, name: nextProjectCopyName(activeProject.name, p.map(project => project.name)), files: activeProject.files.map(file => ({ ...file })) }]); setActiveProjectId(id); setShowProjectMenu(false); }}><Copy/>Duplicate project</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); setShowProjectMenu(false); }}><Save/>Save snapshot</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); setShowHistory(true); openWorkbenchPanel("history"); }}><History/>Version history <span className="rn-menu-count">{snapshots.length}</span></button>
            </section>
            <section className="rn-project-menu-group" aria-label="Utilities">
              <details className="rn-project-submenu"><summary><Download/>Export<span className="rn-menu-chevron">›</span></summary><div data-source-required className="rn-project-submenu-content">
                <button type="button" className="rn-project-menu-item" aria-label="Source ZIP" title="Excludes secret files" onClick={() => {
                  setShowProjectMenu(false);
                  try { downloadArchive(activeProject.name, activeProject.files, activeProject.folders ?? []); }
                  catch (error) { void studioAlert(error instanceof Error ? error.message : "Source export failed. Your project remains unchanged."); }
                }}>Source ZIP · excludes secret files</button>
                <button type="button" className="rn-project-menu-item" aria-label="Compiled build" title="Excludes secret files" onClick={() => { void import("../../runtime/codeStudioExport").then(({ studioBuildArchive, studioArchiveBase64 }) => studioBuildArchive(activeProject).then(bytes => downloadFile({ id: "build", name: `${activeProject.name}.zip`, lang: "js", content: "data:application/zip;base64," + studioArchiveBase64(bytes) }))).catch(error => { void studioAlert(error instanceof Error ? error.message : "Export failed."); }); setShowProjectMenu(false); }}>Compiled build · excludes secret files</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { setShowCompiledSource(true); setShowProjectMenu(false); }}>Inspect compiled source</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { void buildPlaygroundExport(activeProject).then(({ html }) => navigator.clipboard.writeText(html)).then(() => setLectureDemoStatus("Browser-ready HTML copied.")); setShowProjectMenu(false); }}><Clipboard/>Copy compiled HTML</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(file => file.lang === "css").map(file => file.content).join("\n"))).then(() => setLectureDemoStatus("Compiled CSS copied.")); setShowProjectMenu(false); }}>Copy compiled CSS</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(file => file.lang === "js").map(file => file.content).join("\n"))).then(() => setLectureDemoStatus("Compiled JavaScript copied.")); setShowProjectMenu(false); }}>Copy compiled JavaScript</button>
              </div></details>
              <details className="rn-project-submenu"><summary><Archive/>Backup and restore<span className="rn-menu-chevron">›</span></summary><div className="rn-project-submenu-content">
                <button type="button" className="rn-project-menu-item" onClick={() => { onBackupWorkspace(); setShowProjectMenu(false); }}>Back up workspace</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { onImportWorkspace(); setShowProjectMenu(false); }}>Restore workspace</button>
              </div></details>
              {<details className="rn-project-submenu"><summary><Code/>Website essentials<span className="rn-menu-chevron">›</span></summary><div className="rn-project-submenu-content">
                <button type="button" className="rn-project-menu-item" onClick={async () => {
                  if (activeProject.files.some(file => file.name === "sitemap.xml" || file.name === "public/sitemap.xml")) {
                    await studioAlert("This project already has sitemap.xml. It was left unchanged.");
                    return;
                  }
                  const deploymentUrl = await studioPrompt("Enter the confirmed HTTPS deployment URL (include a GitHub Pages project path when needed). This creates entries for the project's HTML pages.", "https://", "Create sitemap.xml");
                  if (!deploymentUrl?.trim()) return;
                  try {
                    const content = createWebsiteSitemap(activeProject, deploymentUrl);
                    updateProject(project => ({ ...project, files: [...project.files, { id: crypto.randomUUID(), name: "public/sitemap.xml", lang: "js", content }] }));
                    setLectureDemoStatus("Created sitemap.xml from the confirmed deployment URL. Check the URLs before publishing.");
                    setShowProjectMenu(false);
                  } catch (error) {
                    await studioAlert(error instanceof Error ? error.message : "Could not create sitemap.xml.");
                  }
                }}>Create sitemap.xml</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); void publishDemoRef.current?.().catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Could not create a lecture demo.")); }}>Create lecture demo</button>
                <label>Embed view <RuniumSelect aria-label="Embed view" value={embedView} onChange={event => setEmbedView(event.target.value as typeof embedView)}><option value="split">Editor and results</option><option value="editor">Editor only</option><option value="results">Results only</option></RuniumSelect></label>
                <label><input type="checkbox" checked={embedReadOnly} onChange={event => setEmbedReadOnly(event.target.checked)} /> Read-only embed</label>
                <label><input type="checkbox" checked={!embedReadOnly && embedSaveWork} disabled={embedReadOnly} onChange={event => setEmbedSaveWork(event.target.checked)} /> Save learner work on this device</label>
                <label>Initial file <RuniumSelect aria-label="Embed initial file" value={embedFile} onChange={event => setEmbedFile(event.target.value)}><option value="">Project default</option>{activeProject.files.filter(file => !file.content.startsWith("data:")).map(file => <option key={file.id} value={file.name}>{file.name}</option>)}</RuniumSelect></label>
                <label>Appearance <RuniumSelect aria-label="Embed appearance" value={embedTheme} onChange={event => setEmbedTheme(event.target.value)}><option value="dark">Dark</option><option value="light">Light</option></RuniumSelect></label>
                <label><input type="checkbox" checked={embedAutoRun} onChange={event => setEmbedAutoRun(event.target.checked)} /> Run automatically</label>
                <label>Exercise checks <RuniumSelect aria-label="Embed exercise checks" value={testFile} onChange={event => setTestFile(event.target.value)}><option value="">None</option>{activeProject.files.filter(file => /(?:\.test|\.spec)\.[cm]?[jt]sx?$/i.test(file.name)).map(file => <option key={file.id} value={file.name}>{file.name}</option>)}</RuniumSelect></label>
                <button type="button" className="rn-project-menu-item" onClick={() => {
                  try {
                    const artifact = createCodeStudioArtifact(activeProject);
                    if (testFile && activeProject.files.some(file => file.name === testFile)) artifact.testFile = testFile;
                    artifact.mode = embedView === "editor" ? "editable" : embedView;
                    artifact.permissions.edit = !embedReadOnly;
                    artifact.persistence = { saveLearnerWork: !embedReadOnly && embedSaveWork };
                    artifact.execution.autoRun = embedAutoRun;
                    const encoded = encodeStudioShare(artifact);
                    if (encoded.length > 16000) throw new Error("Project is too large for an embed link. Export a build instead.");
                    const url = new URL(browserPathForRoute("/embed/code-studio"), window.location.origin);
                    if (embedFile && activeProject.files.some(file => file.name === embedFile)) url.searchParams.set("file", embedFile);
                    url.searchParams.set("theme", embedTheme); url.searchParams.set("view", embedView); url.searchParams.set("readonly", embedReadOnly ? "1" : "0"); url.hash = `code=${encoded}`;
                    void navigator.clipboard.writeText(`<iframe src="${url.href.replace(/&/g, "&amp;")}" title="Runium example" loading="lazy" width="100%" height="480"></iframe>`).then(() => setLectureDemoStatus("Embed code copied. It includes your project source.")).catch(() => setLectureDemoStatus("Could not copy embed code."));
                    setShowProjectMenu(false);
                  } catch (error) { setLectureDemoStatus(error instanceof Error ? error.message : "Could not encode embed."); }
                }}>Copy embed code</button>
                <button type="button" className="rn-project-menu-item" onClick={() => { setShowCapabilities(value => !value); setShowProjectMenu(false); }}>Runtime capabilities</button>
              </div></details>}
              <button type="button" className="rn-project-menu-item" onClick={() => { props.onGuide(); setShowProjectMenu(false); }}>Getting started</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { props.onWorkflows(); setShowProjectMenu(false); }}>Workflows</button>
              <a className="rn-project-menu-item" href="#/home/library" onClick={() => setShowProjectMenu(false)}>Project library</a>
              <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); void studioAlert(buildIdentityText()); }}><Info/>About Runium</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); window.dispatchEvent(new Event("runium-open-ai-connections")); }}><Sparkles/>AI Connections</button>
              <button type="button" className="rn-project-menu-item" onClick={() => { setShowProjectMenu(false); window.dispatchEvent(new Event("lycium-project-settings-open")); }}><Settings/>Project settings</button>
            </section>
            {projects.length > 1 && <section data-source-required className="rn-project-menu-group rn-project-menu-danger" aria-label="Destructive actions"><button type="button" className="rn-project-menu-item" onClick={async () => { if (!await studioConfirm(`Delete "${activeProject.name}"? You can restore it from trash.`, "Delete project")) return; const id = activeProject.id; const next = projects.filter(project => project.id !== id); setSaveState("saving"); void saveSandboxProjects(next, projects).then(() => { setDeletedProjects(old => [structuredClone(activeProject), ...old.filter(project => project.id !== id)].slice(0, 10)); setProjects(next); setActiveProjectId(next[0].id); setActiveFileId(next[0].files[0]?.id ?? ""); setRunProject(next[0]); setShowProjectMenu(false); setSaveState("saved"); }).catch(async () => { setSaveState("error"); await studioAlert("Project could not be deleted safely. Save or export your changes and retry."); }); }}><Trash2/>Delete project</button></section>}
          </div>
          {deletedProjects.length > 0 && <section aria-label="Deleted projects" className="cp-snapshot-list">
            <strong>Deleted projects</strong>
            {deletedProjects.map(p => <div key={p.id}><span>{p.name}</span><button type="button" onClick={() => {
              setProjects(old => [...old.filter(existing => existing.id !== p.id), structuredClone(p)]); setActiveProjectId(p.id);
              setActiveFileId(p.files[0]?.id ?? ""); setRunProject(p);
              setPreviewStopped(false); setRunKey(key => key + 1);
              setDeletedProjects(old => old.filter(item => item.id !== p.id)); setShowProjectMenu(false);
            }}>Restore project</button></div>)}
          </section>}
        </section>
      )}

  </div>;
}

export { PreviewSizeControl as CodeStudioPreviewSize } from "./PreviewSizeControl";
