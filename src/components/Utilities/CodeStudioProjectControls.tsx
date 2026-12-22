import { encodeStudioShare } from "../../runtime/codeStudioShare";
import { getGitHubPagesStatus, listGitHubRepositories, loadProjectPublicationHistory, publishProjectToGitHubPages, recordProjectPublication, type GitHubPagesStatus, type GitHubRepoSummary, type PublishResult, type StudioPublicationRecord } from "../../runtime/codeStudioPublish";
import { createTemplateFromProject } from "../../runtime/codeStudioTemplates";
import { createWebsiteSitemap } from "../../runtime/websiteSitemap";
import { RuniumSelect } from "./RuniumSelect";
import { studioAlert, studioConfirm, studioPrompt } from "./RuniumDialog";
"use client";
import React from "react";
import { AlignLeft, Bug, Code2, ChevronDown, History, Monitor, PanelLeft, Play, Plus, Settings, Share2, Smartphone, Sparkles, Tablet } from "lucide-react";
import { makeProject } from "./codePlaygroundHelpers";
import { saveSandboxProjects } from "./codePlaygroundStorage";
import type { SandboxProject } from "./codePlaygroundHelpers";
import { PRESETS } from "./codePlaygroundHelpers";
import { downloadFile, downloadArchive } from "./codeStudioDownloads";
import { createCodeStudioArtifact } from "./codeStudioArtifact";
import { buildPlaygroundExport } from "./playgroundExport";
import { browserPathForRoute } from "../../utils/courseRouting";
import { importPlayground } from "./playgroundImport";

type Setter<T> = React.Dispatch<React.SetStateAction<T>>;
interface Props {
  saveLabel: string;
  onBackupWorkspace: () => void; onImportWorkspace: () => void;
  defaultSimple: boolean; setDefaultSimple: Setter<boolean>;
  playgroundMode: boolean; setPlaygroundMode: Setter<boolean>;
  vibeMode: boolean; setVibeMode: Setter<boolean>;
  setShowStartScreen: Setter<boolean>; playgroundImportRef: React.RefObject<HTMLInputElement | null>;
  openProjectCopy: (project: SandboxProject) => void; setLectureDemoStatus: Setter<string>;
  openWorkbenchPanel: (type: string, projectId?: string) => void; activeProject: SandboxProject;
  projects: SandboxProject[]; setProjects: Setter<SandboxProject[]>; setActiveProjectId: Setter<string>; setActiveFileId: Setter<string>;
  setShowProjectMenu: Setter<boolean>; showProjectMenu: boolean;
  publishDemoRef: React.RefObject<(() => Promise<unknown>) | null>;
  showCapabilities: boolean; setShowCapabilities: Setter<boolean>; requestFormat: () => void; formatStatus: string;
  activeFile: SandboxProject["files"][number]; saveNow: () => Promise<unknown>;
  setShared: Setter<boolean>; shared: boolean; triggerRun: () => void; stopPreview: () => void; previewStopped: boolean;
  loadProjectTemplate: (key: string) => void; embedView: "split" | "editor" | "results"; setEmbedView: Setter<any>;
  embedReadOnly: boolean; setEmbedReadOnly: Setter<boolean>; embedSaveWork: boolean; setEmbedSaveWork: Setter<boolean>;
  setShowCompiledSource: Setter<boolean>; saveAsTemplate: () => void; updateProject: (fn: (p: SandboxProject) => SandboxProject) => void;
  autoSave: boolean; setAutoSave: Setter<boolean>; formatOnSave: boolean; setFormatOnSave: Setter<boolean>; formatOnPaste: boolean; setFormatOnPaste: Setter<boolean>;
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
    setShared, shared, triggerRun, stopPreview, previewStopped, loadProjectTemplate, embedView, setEmbedView, embedReadOnly, setEmbedReadOnly,
    embedSaveWork, setEmbedSaveWork, setShowCompiledSource, saveAsTemplate, updateProject, autoSave, setAutoSave,
    formatOnSave, setFormatOnSave, formatOnPaste, setFormatOnPaste, autoRun, setAutoRun, debounceMs, setDebounceMs, files, setShowHistory, showHistory,
    snapshots, saveSnapshot, setSaveState, deletedProjects, setDeletedProjects, setRunProject, setPreviewStopped,
    setRunKey, setCompareSnapshotId, compareSnapshotId, restoreSnapshot, comparisonSnapshot, snapshotDiff } = props;
  const [showPublish, setShowPublish] = React.useState(false);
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
    if (showProjectMenu) projectPanel.current?.querySelector<HTMLElement>("button")?.focus();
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
  return <div className="rn-project-chrome" onKeyDown={event => {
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
              void importPlayground(file).then(openProjectCopy).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Import failed."));
            }
          }} />
          <RuniumSelect value={activeProject.id} onChange={(e) => { setActiveProjectId(e.target.value); const np = projects.find((p) => p.id === e.target.value); if (np?.files[0]) setActiveFileId(np.files[0].id); }} className="cp-select" aria-label="Select project">
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </RuniumSelect>
          <button ref={projectTrigger} type="button" onClick={() => { setShowPublish(false); setShowProjectMenu(m => !m); }} className="cp-btn" aria-expanded={showProjectMenu} aria-controls="runium-project-options" aria-label="Project Options">
            Project <ChevronDown size={12} />
          </button>
        </div>

          <div className="rn-project-navigation">
            <div className="cp-segmented rn-mode-switch" data-active-view={vibeMode ? "vibe" : playgroundMode ? "simple" : "advanced"} role="group" aria-label="Workspace mode">
              <button type="button" data-view="simple" className={playgroundMode && !vibeMode ? "is-active" : ""} aria-pressed={playgroundMode && !vibeMode} onClick={() => { setVibeMode(false); setPlaygroundMode(true); }}><Code2 size={13} aria-hidden="true" />Simple Dev</button>
              <button type="button" data-view="advanced" className={!playgroundMode && !vibeMode ? "is-active" : ""} aria-pressed={!playgroundMode && !vibeMode} onClick={() => { setVibeMode(false); setPlaygroundMode(false); }}><PanelLeft size={13} aria-hidden="true" />Advanced Dev</button>
              <button type="button" data-view="vibe" className={vibeMode ? "is-active" : ""} aria-pressed={vibeMode} onClick={() => setVibeMode(true)}><Sparkles size={13} aria-hidden="true" />Vibe Code</button>
            </div>
          </div>
        <div className="cp-toolbar-group rn-project-actions">
          <span className="rn-save-state" role="status">{props.saveLabel}</span>
          <button type="button" className="cp-btn" onClick={() => { void saveNow(); }}>Save</button>
          <button ref={publishTrigger} type="button" aria-expanded={showPublish} onClick={() => { setShowProjectMenu(false); setShowPublish(v => !v); }} className={`cp-btn ${showPublish ? "is-active" : ""}`}>Publish</button>
          <button type="button" title="Copy a portable project snapshot link" onClick={() => { void shareSnapshot(); }} className="cp-btn" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Share2 size={13} />{shared ? "Copied!" : "Share"}
          </button>
          <button type="button" className="cp-btn" onClick={stopPreview} disabled={previewStopped}>Stop</button>
          <button type="button" onClick={triggerRun} className="cp-btn cp-btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
            <Play size={13} />Run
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
        <section ref={projectPanel} id="runium-project-options" className="rn-project-popover rn-project-options-popover" aria-label="Project options">
          <div className="rn-project-menu-grid">
          <button type="button" className="cp-btn" onClick={() => setShowStartScreen(true)}>Templates</button>
          <button type="button" className="cp-btn" onClick={() => playgroundImportRef.current?.click()}>Import</button>
          <button type="button" onClick={async () => { const name = (await studioPrompt("New project name:", `Project ${projects.length + 1}`))?.trim(); if (!name) return; const proj = makeProject(name, "vanilla"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); }} className="cp-btn" title="New Project" aria-label="New Project">
            <Plus size={15} /> New project
          </button>
          <button type="button" onClick={async () => { const name = (await studioPrompt("New Python project name:", `Python project ${projects.length + 1}`))?.trim(); if (!name) return; const proj = makeProject(name, "python"); setProjects((p) => [...p, proj]); setActiveProjectId(proj.id); setActiveFileId(proj.files[0].id); openWorkbenchPanel("python", proj.id); }} className="cp-btn" title="New Python project" aria-label="New Python project">
            <Plus size={15} /> New Python project
          </button>
          {!playgroundMode && <button type="button" className="cp-btn" onClick={() => downloadArchive(activeProject.name, activeProject.files, activeProject.folders ?? [])}>Source ZIP</button>}
          <button type="button" className="cp-btn" onClick={() => {
            void import("../../runtime/codeStudioExport").then(({ studioBuildArchive, studioArchiveBase64 }) => studioBuildArchive(activeProject)
              .then(bytes => downloadFile({ id: "build", name: `${activeProject.name}.zip`, lang: "js", content: "data:application/zip;base64," + studioArchiveBase64(bytes) })))
              .catch(error => { void studioAlert(error instanceof Error ? error.message : "Export failed."); });
          }}>Export build</button>
          <button type="button" className="cp-btn" onClick={async () => {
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
          {!playgroundMode && <button type="button" onClick={() => openWorkbenchPanel("explorer")} className="cp-icon-btn" title="Open Explorer" aria-label="Open Explorer">
            <PanelLeft size={15} />
          </button>}
          <button type="button" onClick={() => openWorkbenchPanel("settings")} className="cp-icon-btn" title="Project Settings" aria-label="Project Settings">
            <Settings size={15} />
          </button>
          {!playgroundMode && <><button type="button" onClick={() => openWorkbenchPanel("problems")} className="cp-icon-btn" title="Problems" aria-label="Open Problems panel"><Bug size={15} /></button>
          <button type="button" onClick={() => { void publishDemoRef.current?.().catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Could not create a lecture demo.")); }} className="cp-btn" title="Save project versions as a Slideshow-ready interactive code demonstration">Lecture demo</button>
          <button type="button" onClick={() => setShowCapabilities((visible) => !visible)} className={`cp-btn ${showCapabilities ? "cp-btn-active" : ""}`} title="Show the supported language, runtime, and security manifest">Runtime</button>
          <button type="button" onClick={() => requestFormat()} className="cp-icon-btn" title={formatStatus || "Format current file (Ctrl/Cmd+Shift+F)"} aria-label="Format current file" disabled={!activeFile || activeFile.content.startsWith("data:")}>
            <AlignLeft size={15} />
          </button>
          </>}

            <label className="cp-autorun">Default view <RuniumSelect className="cp-select" value={defaultSimple ? "simple" : "advanced"} onChange={e => setDefaultSimple(e.target.value === "simple")}><option value="simple">Simple Dev</option><option value="advanced">Advanced Dev</option></RuniumSelect></label>
            <RuniumSelect aria-label="Load project template" onChange={(event) => {
              loadProjectTemplate(event.currentTarget.value);
              // Loading a template closes this popover. Return focus to its trigger so
              // keyboard users can continue through the toolbar instead of landing on body.
              requestAnimationFrame(() => projectTrigger.current?.focus());
            }} defaultValue="" className="cp-select">
              <option value="" disabled>Load Template...</option>
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </RuniumSelect>
            <details className="cp-embed-options"><summary>Embed example</summary>
              <label>View <RuniumSelect value={embedView} onChange={e => setEmbedView(e.target.value as typeof embedView)}><option value="split">Editor and results</option><option value="editor">Editor only</option><option value="results">Results only</option></RuniumSelect></label>
              <label><input type="checkbox" checked={embedReadOnly} onChange={e => setEmbedReadOnly(e.target.checked)} /> Read-only</label>
              <label><input type="checkbox" checked={!embedReadOnly && embedSaveWork} disabled={embedReadOnly} onChange={e => setEmbedSaveWork(e.target.checked)} /> Save learner work on this device</label>
              <label>Initial file <RuniumSelect value={embedFile} onChange={e => setEmbedFile(e.target.value)}><option value="">Project default</option>{activeProject.files.filter(f => !f.content.startsWith("data:")).map(f => <option key={f.id} value={f.name}>{f.name}</option>)}</RuniumSelect></label>
              <label>Appearance <RuniumSelect value={embedTheme} onChange={e => setEmbedTheme(e.target.value)}><option value="dark">Dark</option><option value="light">Light</option></RuniumSelect></label>
              <label><input type="checkbox" checked={embedAutoRun} onChange={e => setEmbedAutoRun(e.target.checked)} /> Run automatically</label>
              <label>Exercise checks <RuniumSelect value={testFile} onChange={e => setTestFile(e.target.value)}>
                <option value="">None</option>
                {activeProject.files.filter(file => /(?:\.test|\.spec)\.[cm]?[jt]sx?$/i.test(file.name))
                  .map(file => <option key={file.id} value={file.name}>{file.name}</option>)}
              </RuniumSelect></label>
              <button type="button" className="cp-btn" onClick={() => {
                const artifact = createCodeStudioArtifact(activeProject);
                if (testFile && activeProject.files.some(file => file.name === testFile)) artifact.testFile = testFile;
                artifact.mode = embedView === "editor" ? "editable" : embedView;
                artifact.permissions.edit = !embedReadOnly;
                artifact.persistence = { saveLearnerWork: !embedReadOnly && embedSaveWork };
                artifact.execution.autoRun = embedAutoRun;
                let encoded: string;
                try { encoded = encodeStudioShare(artifact); } catch (error) { setLectureDemoStatus(error instanceof Error ? error.message : "Could not encode embed."); return; }
                if (encoded.length > 16000) { setLectureDemoStatus("Project is too large for an embed link. Export a build instead."); return; }
                const url = new URL(browserPathForRoute("/embed/code-studio"), window.location.origin);
                if (embedFile && activeProject.files.some(f => f.name === embedFile)) url.searchParams.set("file", embedFile);
                url.searchParams.set("theme", embedTheme);
                url.searchParams.set("view", embedView); url.searchParams.set("readonly", embedReadOnly ? "1" : "0"); url.hash = `code=${encoded}`;
                const snippet = `<iframe src="${url.href.replace(/&/g, "&amp;")}" title="Runium example" loading="lazy" width="100%" height="480"></iframe>`;
                void navigator.clipboard.writeText(snippet).then(() => setLectureDemoStatus("Embed code copied. It includes your project source.")).catch(() => setLectureDemoStatus("Could not copy embed code."));
              }}>Copy embed code</button>
            </details>
            <button type="button" className="cp-btn" onClick={() => { setShowCompiledSource(true); setShowProjectMenu(false); }}>Inspect compiled source</button>
            <button type="button" className="cp-btn" onClick={onBackupWorkspace}>Back up workspace</button>
            <button type="button" className="cp-btn" onClick={onImportWorkspace}>Restore workspace</button>
            <button type="button" className="cp-btn" onClick={() => { createTemplateFromProject(activeProject, activeProject.name); setLectureDemoStatus("Saved as custom template."); setShowProjectMenu(false); }}>Save as template</button>
            <button type="button" className="cp-btn" onClick={saveAsTemplate}>Save named workspace template</button>
            <button type="button" className="cp-btn" onClick={async () => { const name = (await studioPrompt("Enter a new name for this project:", activeProject.name, "Rename project"))?.trim(); if (name) updateProject(p => ({ ...p, name })); }}>Rename</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ html }) => navigator.clipboard.writeText(html)).then(() => setLectureDemoStatus("Browser-ready HTML copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled HTML</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "css").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled CSS copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled CSS</button>
            <button type="button" className="cp-btn" onClick={() => {
              void buildPlaygroundExport(activeProject).then(({ compiled }) => navigator.clipboard.writeText(compiled.files.filter(f => f.lang === "js").map(f => f.content).join("\n"))).then(() => setLectureDemoStatus("Compiled JavaScript copied.")).catch(error => setLectureDemoStatus(error instanceof Error ? error.message : "Copy failed."));
            }}>Copy compiled JS</button>
            <label className="cp-autorun"><input type="checkbox" checked={autoSave} onChange={e => setAutoSave(e.target.checked)} /> Autosave</label>
            <label className="cp-autorun"><input type="checkbox" checked={formatOnSave} onChange={e => setFormatOnSave(e.target.checked)} /> Format on save</label>
            <label className="cp-autorun"><input type="checkbox" checked={formatOnPaste} onChange={e => setFormatOnPaste(e.target.checked)} /> Format on paste</label>
            <label className="cp-autorun"><input type="checkbox" checked={autoRun} onChange={e => setAutoRun(e.target.checked)} /> Auto-run</label>
            <label>Debounce (ms) <input type="number" min="100" max="5000" step="100" value={debounceMs} onChange={e => setDebounceMs(Math.max(100, Math.min(5000, Number(e.target.value) || 100)))} /></label>
            <label className="cp-autorun"><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(e) => updateProject((p) => ({ ...p, tailwind: e.target.checked }))} />Tailwind utilities</label>
            <label>Tailwind mode <RuniumSelect aria-label="Tailwind mode" value={activeProject.tailwindMode ?? "runtime"} onChange={event => updateProject(project => ({ ...project, tailwindMode: event.target.value as "runtime" | "build" }))}><option value="runtime">Runtime Play CDN</option><option value="build">Build-time CSS (v4)</option></RuniumSelect></label>
            <button type="button" onClick={() => { const copy = { ...activeProject, id: crypto.randomUUID(), name: `${activeProject.name} (Copy)`, files: activeProject.files.map((f) => ({ ...f })) }; setProjects((p) => [...p, copy]); setActiveProjectId(copy.id); setShowProjectMenu(false); }} className="cp-btn">Duplicate</button>
            <button type="button" onClick={() => downloadArchive(activeProject.name, files, activeProject.folders ?? [])} className="cp-btn" disabled={!files.length}>Download Project ZIP</button>
            <button type="button" onClick={() => setShowHistory((visible) => !visible)} className="cp-btn"><History size={13} />Versions ({snapshots.length})</button>
            <button type="button" onClick={() => { void saveSnapshot().catch(() => setSaveState("error")); }} className="cp-btn">Save Snapshot</button>
            {projects.length > 1 && <button type="button" onClick={async () => { if (!await studioConfirm(`Delete "${activeProject.name}"? You can restore it from trash.`, "Delete project")) return; const deletedProjectId = activeProject.id; const next = projects.filter((p) => p.id !== deletedProjectId); setSaveState("saving"); void saveSandboxProjects(next).then(() => { setDeletedProjects(old => [structuredClone(activeProject), ...old.filter(p => p.id !== deletedProjectId)].slice(0, 10)); setProjects(next); setActiveProjectId(next[0].id); setActiveFileId(next[0].files[0]?.id ?? ""); setRunProject(next[0]); setShowProjectMenu(false); setSaveState("saved"); }).catch(() => setSaveState("error")); }} className="cp-btn">Delete</button>}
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
          <button type="button" onClick={() => setShowProjectMenu(false)} className="cp-btn">Close</button>
          {showHistory && <div className="cp-snapshot-list" aria-label="Project versions">
            {snapshots.length ? snapshots.map((snapshot) => <div key={snapshot.id}>
              <span>{snapshot.label || snapshot.projectName} · {new Date(snapshot.createdAt).toLocaleString()}{snapshot.description ? ` · ${snapshot.description}` : ""}</span>
              <button type="button" onClick={() => setCompareSnapshotId((current) => current === snapshot.id ? null : snapshot.id)}>{compareSnapshotId === snapshot.id ? "Hide diff" : "Compare"}</button>
              <button type="button" onClick={() => restoreSnapshot(snapshot)}>Preview and restore</button>
            </div>) : <small>No saved versions yet.</small>}
            {comparisonSnapshot && <section className="cp-snapshot-diff" aria-label="Snapshot differences">
              <strong>Current project vs {new Date(comparisonSnapshot.createdAt).toLocaleString()}</strong>
              {snapshotDiff.length ? snapshotDiff.map((change) => <div key={change.name} data-kind={change.kind.toLowerCase()}><span>{change.kind}</span><code>{change.name}</code></div>) : <small>No file changes.</small>}
            </section>}
          </div>}
        </section>
      )}

  </div>;
}

export function CodeStudioPreviewSize({ viewport, setViewport, viewportHeight, setViewportHeight }: { viewport: string; setViewport: (value: string) => void; viewportHeight: string; setViewportHeight: (value: string) => void }) {
  return <details className="cp-custom-viewport"><summary title="Preview viewport">Size</summary><div>
          <div className="cp-segmented" role="group" aria-label="Preview viewport">
            <button type="button" onClick={() => { setViewport("100%"); setViewportHeight("100%"); }} className={`cp-icon-btn ${viewport === "100%" ? "is-active" : ""}`} title="Desktop"><Monitor size={14} /></button>
            <button type="button" onClick={() => { setViewport("768px"); setViewportHeight("100%"); }} className={`cp-icon-btn ${viewport === "768px" ? "is-active" : ""}`} title="Tablet"><Tablet size={14} /></button>
            <button type="button" onClick={() => { setViewport("375px"); setViewportHeight("100%"); }} className={`cp-icon-btn ${viewport === "375px" ? "is-active" : ""}`} title="Mobile"><Smartphone size={14} /></button>
          </div>
            <label>Width (px) <input type="number" min="200" max="4096" defaultValue={viewport.endsWith("px") ? parseInt(viewport) : 1024} onChange={e => { const n = Number(e.target.value); if (n >= 200 && n <= 4096) setViewport(n + "px"); }} /></label>
            <label>Height (px) <input type="number" min="200" max="4096" defaultValue={viewportHeight.endsWith("px") ? parseInt(viewportHeight) : 768} onChange={e => { const n = Number(e.target.value); if (n >= 200 && n <= 4096) setViewportHeight(n + "px"); }} /></label>
            <button type="button" onClick={() => { setViewport("100%"); setViewportHeight("100%"); }}>Reset size</button>
          </div></details>;
}
