import { createVibeCodeMode } from "../../runtime/createVibeCodeMode";
import { readablePreviewException } from "../../runtime/previewException";
import { createAgentPreviewInspector } from "../../runtime/agentPreviewSummary";
import { useWorkspaceLocations } from "./useWorkspaceLocations";
import { useRestoreWorkspaceEditor } from "./useRestoreWorkspaceEditor";
import { PreviewThumbnailMenu } from "./PreviewThumbnailMenu";
import { persistGitProject, useConflictChoiceFlush, useLocalProjectPersistence } from "./useLocalProjectPersistence";
import { applyThemePreferences, loadThemePreferences, saveThemePreferences, THEME_CHANGE_EVENT } from "../../runtime/themePreferences";
import { assessStudioImport } from "../../runtime/codeStudioImportCompatibility";
import { recordLibraryActivity } from "../../runtime/projectLibraryModel";
import { hasWorkspaceVibeIntent } from "../../runtime/workspaceOpenIntent";
import { useVibeConnections } from "./useVibeConnections";
import { setFeedbackView } from "../FeedbackDialog";
import { useDetachedPreview } from "./useDetachedPreview";
import { NativeRuntimeSettings } from "./NativeRuntimeSettings";
import { NativeProcessOutput } from "./NativeProcessOutput";
import { useNativeRuntime, type NativeRuntimeController } from "./useNativeRuntime";
import { CodeStudioPreviewSurface } from "./CodeStudioPreviewSurface";
import { RuniumSelect } from "./RuniumSelect";
import { RuniumSpinner } from "./RuniumSpinner";
import { studioAlert, studioChoose, studioConfirm, studioPrompt } from "./RuniumDialog";
import { PopupHeader } from "./PopupHeader";
import { decodeStudioShare } from "../../runtime/codeStudioShare";
"use client";
import { FloatingAgentLauncher, useFloatingAgent, createFloatingBindings } from "./useFloatingAgent";
import { STUDIO_SNIPPET_FILE, STUDIO_SNIPPET_STARTER } from "./studioSnippets";
import { LocalCompletionSettings } from "./LocalCompletionSettings";
import { ProDevCommands } from "./ProDevCommands";
import { CodeStudioPreviewSize, CodeStudioProjectControls } from "./CodeStudioProjectControls";
import { studioPreviewCss } from "./codeStudioPreviewAssets";
import { undoStudioFileOperation, type StudioFileUndo } from "./codeStudioUndo";
import { prepareStudioLanguageReview } from "./codeStudioLanguageEdits";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createVibeContextReference, findVibeContextFile, queueVibeContext, testVibeContextPath, type VibeContextKind } from "../../runtime/vibeContextReferences";
import { WorkbenchHistory, createWorkbenchCommands, parseWorkbenchQuery, rankWorkbenchItems, rankWorkbenchFiles, readWorkbenchRecent, recordWorkbenchRecent } from "../../runtime/proWorkbenchNavigation";
import { lazy, Suspense } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, ChevronsDownUp, Copy, Download, ExternalLink, FileCode2, FilePlus, Folder, FolderDown, FolderPlus, Maximize2, Minimize2, Monitor, MoreVertical, Network, Pencil, Play, Plus, RefreshCw, ScanSearch, Search, Square, Trash2, Upload } from "lucide-react";
import { downloadFile, downloadArchive, downloadLoadedProjectArchive } from "./codeStudioDownloads";
import { ExplorerFilePage, indexExplorerFiles } from "./ExplorerFilePage";
import { sameProject, snapshotProject } from "./projectFileStorage";
import { readFileForAgent, readProjectForAgent, retainUnloadedAgentFiles, useProjectBodyLoading } from "./useProjectBodyLoading";
import { explorerMenuPosition } from "./explorerMenuPosition";
import { useProjectBroadcast } from "./useProjectBroadcast";
import { useProjectSearch } from "./useProjectSearch";
import { loadLanguageProject } from "./lazyProjectLanguage";
import { ProjectSourcePanel } from "./ProjectSourcePanel";
import { projectRevision } from "./projectFileStorage";
import { readStudioUploads, readStudioArchive, mergeStudioImports, mimeTypeForFile, type ImportChoice } from "./codeStudioProjectImports";
import { getProjectSnapshotRetention, loadInitialProjectMetadata, loadProjectSnapshots, loadSandboxProjects, loadStudioProjects, saveProjectSnapshot, saveSandboxProjects, setProjectSnapshotRetention, trimProjectSnapshotHistory, updateProjectSnapshotDetails, type SandboxSnapshot } from "./codePlaygroundStorage";
import { ProjectLoadingExplorer } from "./ProjectLoadingExplorer";
import "./codePlayground.css";
import "./studioShell.css";
import { CodeStudioEditor } from "./CodeStudioEditor";
import { StudioBetaGuide } from "./StudioBetaGuide";
import { StudioWorkflowsDialog } from "./StudioWorkflowsDialog";
import { StudioPowerDialogs, StudioSymbolLocations, workspaceWorkflowHost } from "./StudioPowerDialogs";
import { RuniumAiConnections } from "./RuniumAiConnections";
import { formatFileContents } from "./studioFileFormatting";
import { playgroundConfig, preparePlaygroundProject } from "./playgroundPipeline";
import { lintProjectFiles } from "../../compiler/browserLinter";
import { isStudioStyleOnlyUpdate } from "./codeStudioStyleUpdate";
import { isStudioHotUpdate } from "./codeStudioHotUpdate";
import { CodeStudioCompiledSource } from "./CodeStudioCompiledSource";
import { CodeStudioDiffReview } from "./CodeStudioDiffReview";
import { CodeStudioRevisionComparison } from "./CodeStudioRevisionComparison";
import { CODE_STUDIO_AGENT_MANIFEST, CodeStudioAgent, type AgentReply } from "../../runtime/codeStudioAgent";
import { CodeStudioExecutionHistory, type CodeStudioExecution } from "../../runtime/codeStudioExecutions";
import { startExplorerDrag, readExplorerDrop } from "./codeStudioExplorerDrag";
import { transferProjectPath, projectPath, createProjectDirectory, writeProjectText, editProjectSelection, removeProjectPath, projectDirectories } from "../../runtime/codeStudioFilesystem";
import { StudioSettingsSearch } from "./StudioSettingsSearch";
import { useStudioSearchFilters, StudioSearchFilters, StudioSearchResults, StudioReplaceReview } from "./StudioSearchControls";
import { CODE_STUDIO_CAPABILITIES, MAX_PREVIEW_SESSION_MS, MAX_PREVIEW_SOURCE_BYTES } from "./codeStudioCapabilities";
import { checkStudioPreviewBudget } from "../../runtime/codeStudioPreviewBudget";
import { analyzeProjectImportsAsync, type ProjectLanguageDiagnostic } from "./codeStudioLanguageIntelligence";
import { analyzeCodeStudioProject, findCodeStudioDefinition, queryCodeStudioLanguage, lintCodeStudioProject, inspectCodeStudioArchitecture } from "./codeStudioTypecheckClient";
import { studioLanguageFiles } from "../../runtime/codeStudioBrowserPackages";
import type { TypeScriptDiagnostic, StudioLanguageQuery, StudioLanguageResult } from "./codeStudioTypeScriptService";
import { browserPathForRoute } from "../../utils/courseRouting";
import { getArtifact, publishArtifact } from "../../runtime/artifactHandoff";
import { demoStageProject, parseCodeStudioLectureDemo } from "../../runtime/codeStudioLectureDemo";
import { buildCodeStudioLectureDemo } from "../../runtime/codeStudioLectureDemo";
import { compileSandboxProject, mapCompiledSourceLocation, selectStudioEntry } from "./codePlaygroundCompiler";
import { makePreviewFailureReport, type PreviewFailureReport } from "./previewFailureReport";
import { studioProjectRevisionId } from "../../runtime/codeStudioRevision";
import { runMcpStudioGit } from "./mcpStudioGit";
import type { StudioBuildGraph } from "./codePlaygroundCompiler";
import { studioStackFrames } from "../../runtime/codeStudioStack";
import { loadVibeWorkspace, loadVisualDevWorkspace, visualDevEnabled } from "./codeStudioViewLoaders";
import { visualDevWorkspaceBindings } from "./visualDevWorkspaceBindings";
const VisualDevWorkspace = lazy(loadVisualDevWorkspace);
const CodeStudioPlayground = lazy(() => import("./CodeStudioPlayground").then(m => ({ default: m.CodeStudioPlayground })));
const CodeStudioVibeWorkspace = lazy(() => loadVibeWorkspace().then(m => ({ default: m.CodeStudioVibeWorkspace })));
const CodeStudioGitPanel = lazy(() => import("./CodeStudioGitPanel").then(m => ({ default: m.CodeStudioGitPanel })));
const CodeStudioPythonPanel = lazy(() => import("./CodeStudioPythonPanel").then(m => ({ default: m.CodeStudioPythonPanel })));
const DockableWorkbench = lazy(() => import("../Workbench/DockableWorkbench").then(m => ({ default: m.DockableWorkbench })));
import { CODE_STUDIO_PANEL_DEFINITIONS, CODE_STUDIO_WORKBENCH_PRESETS, DEFAULT_CODE_STUDIO_WORKBENCH_PRESET } from "./codeStudioWorkbenchConfig";
import { inspectStudioDependencies } from "../../runtime/codeStudioDependencies";
import { runStudioTests } from "./codeStudioTests";
import { CodeStudioTestsPanel } from "./CodeStudioTestsPanel";
import { CodeStudioPythonAgentHost, type PythonAgentHandle } from "./CodeStudioPythonAgent";
import { CodeStudioAssetsPanel } from "./CodeStudioAssetsPanel";
import { CodeStudioBuildExtras } from "./CodeStudioBuildExtras";
import { CodeStudioTerminal } from "./CodeStudioTerminal";
import { CodeStudioEditorGroup, type EditorNavigationRequest } from "./CodeStudioEditorGroup";
import { lintSqlProject, lintStyleProject } from "./codeStudioFormatting";
import { CodeStudioDebugConsole } from "./CodeStudioDebugConsole";
import { CODE_STUDIO_ACTIVITY_ITEMS } from "./codeStudioActivityItems";
import { CodeStudioCapabilitiesPanel } from "./CodeStudioCapabilitiesPanel";
import { studioAgentAdapters } from "./codeStudioAgentAdapters";
const CodeStudioStepperPanel = lazy(() => import("./CodeStudioStepperPanel").then(m => ({ default: m.CodeStudioStepperPanel })));
import { CodeStudioBuildOutput, type BuildOutputEntry } from "./CodeStudioBuildOutput";
import { studioBuildDiagnostics } from "../../runtime/codeStudioBuild";
import { CodeStudioNetworkPanel } from "./CodeStudioNetworkPanel";
import { CodeStudioProblemsPanel, type CodeStudioProblem } from "./CodeStudioProblemsPanel";
import { PanelIconButton, PanelOverflowMenu, PanelToolbar } from "./CodeStudioPanelPrimitives";
import { WorkbenchInlineHeader } from "../Workbench/WorkbenchInlineHeader";
import { readStudioPreviewStorage, commitStudioPreviewStorage, PreviewStorageConflictError } from "../../runtime/codeStudioPreviewStorage";
import { compareStudioDirectoryChanges, pickStudioDirectory, readStudioDirectory, studioDirectorySnapshot, writeStudioDirectoryFile, type StudioDirectoryHandle } from "../../runtime/codeStudioLocalDirectory";
import { sameProjectFileSnapshot, PreviewInactivityGuard } from "./studioWorkspaceGuards";
import {
  buildSandboxedSrcDoc,
  inferLang,
  makeProject,
  forkSandboxProject,
  PRESETS,
  type ConsoleEntry,
  type SandboxProject,
} from "./codePlaygroundHelpers";
import { FileIcon } from "./CodeStudioFileIcon";
import type { SimpleExplorerActions } from "../../runtime/simpleDevLayout";
import { explorerFileSection, isHiddenExplorerPath } from "./codeStudioExplorerFiles";
export function CodeStudioWorkspace() {
  const nativeRef = useRef<NativeRuntimeController | null>(null);
  const modelConnection = useVibeConnections();
  const [agentConnection, setAgentConnection] = useState("");
  const [projects, setProjects] = useState<SandboxProject[]>(() => [makeProject("My Sandbox", "counter")]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [loadingProjectMetadata, setLoadingProjectMetadata] = useState<SandboxProject | null>(null);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const pythonAgent = useRef<PythonAgentHandle>(null);
  const [deletedProjects, setDeletedProjects] = useState<SandboxProject[]>([]);
  const [trashLoaded, setTrashLoaded] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lycium.code-studio.trash.v1") ?? "[]");
      if (Array.isArray(saved)) setDeletedProjects(saved.filter(p => p && typeof p.id === "string" && Array.isArray(p.files)));
    } catch { /* Ignore invalid local trash. */ }
    setTrashLoaded(true);
  }, []);
  useEffect(() => {
    if (!trashLoaded) return;
    try { localStorage.setItem("lycium.code-studio.trash.v1", JSON.stringify(deletedProjects)); }
    catch { setSaveState("error"); }
  }, [deletedProjects, trashLoaded]);
  const [saveState, setSaveState] = useState<"saving" | "saved" | "error">("saving");
  const [activeProjectId, setActiveProjectId] = useState<string>(() => projects[0].id);
  const [workbenchPanelRequest, setWorkbenchPanelRequest] = useState<{ type: string; projectId: string; requestId: string } | null>(null);
  const [activeFileId, setActiveFileId] = useState("html");
  const [editorNavigation, setEditorNavigation] = useState<EditorNavigationRequest | null>(null);
  const [pendingShared, setPendingShared] = useState<SandboxProject | null>(null);
  const localDirectorySessionsRef = useRef(new Map<string, { handle: StudioDirectoryHandle; baseline: Map<string, string> }>());
  const [localDirectoryConnection, setLocalDirectoryConnection] = useState<{ projectId: string; name: string } | null>(null);
  const [localDirectoryNotice, setLocalDirectoryNotice] = useState("");
  const [localDirectoryConflicts, setLocalDirectoryConflicts] = useState<string[]>([]);
  useEffect(() => {
    const session = localDirectorySessionsRef.current.get(activeProjectId);
    setLocalDirectoryConnection(session ? { projectId: activeProjectId, name: session.handle.name } : null);
    setLocalDirectoryNotice("");
    setLocalDirectoryConflicts([]);
  }, [activeProjectId]);
  const [showStartScreen, setShowStartScreen] = useState(false);
  const [userTemplates, setUserTemplates] = useState<SandboxProject[]>([]);
  const playgroundImportRef = useRef<HTMLInputElement>(null);
  const workspaceImportRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try { setUserTemplates(JSON.parse(localStorage.getItem("lycium.code-studio.templates.v1") ?? "[]")); } catch { /* no saved templates */ }
  }, []);
  const [readOnlySharePreview, setReadOnlySharePreview] = useState<{ srcDoc: string; blobUrls: string[]; name: string } | null>(null);
  const [undoProject, setUndoProject] = useState<StudioFileUndo | null>(null);
  const pendingUndoCapture = useRef(false);
  const rememberFileOperation = (_project: SandboxProject) => {
    pendingUndoCapture.current = true;
  };
  const [tabConflict, setTabConflict] = useState<{ current: SandboxProject; incoming: SandboxProject | null } | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showWorkflows, setShowWorkflows] = useState<"tasks" | "workflows" | null>(null);
  const [powerDialog, setPowerDialog] = useState<"architecture" | "history" | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickOpenQuery, setQuickOpenQuery] = useState("");
  const [quickOpenMode, setQuickOpenMode] = useState<"files" | "commands">("files");
  const [quickOpenIndex, setQuickOpenIndex] = useState(0);
  const quickOpenReturnFocusRef = useRef<HTMLElement | null>(null);
  const navigationActionsRef = useRef<(direction: -1 | 1) => boolean>(() => false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [searchCaseSensitive, setSearchCaseSensitive] = useState(false);
  const [searchRegex, setSearchRegex] = useState(false);
  const [searchSelection, setSearchSelection] = useState<{ fileId: string; from: number; to: number; id: number }>();
  const [showCompiledSource, setShowCompiledSource] = useState(false);
  const [showProjectMenu, setShowProjectMenu] = useState(false);
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const projectSettingsCloseButtonRef = useRef<HTMLButtonElement>(null);
  const projectSettingsWasOpenRef = useRef(false);
  useEffect(() => {
    if (showProjectSettings) {
      projectSettingsWasOpenRef.current = true;
      requestAnimationFrame(() => projectSettingsCloseButtonRef.current?.focus());
    } else if (projectSettingsWasOpenRef.current) {
      projectSettingsWasOpenRef.current = false;
      requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('button[aria-label="Project settings"]')?.focus());
    }
  }, [showProjectSettings]);
  useEffect(() => {
    const openSettings = () => setShowProjectSettings(true);
    window.addEventListener("lycium-project-settings-open", openSettings);
    return () => window.removeEventListener("lycium-project-settings-open", openSettings);
  }, []);
  useEffect(() => {
    if (!showProjectSettings) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowProjectSettings(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showProjectSettings]);
  const [embedView, setEmbedView] = useState<"split" | "editor" | "results">("split");
  const [embedReadOnly, setEmbedReadOnly] = useState(true);
  const [embedSaveWork, setEmbedSaveWork] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [snapshots, setSnapshots] = useState<SandboxSnapshot[]>([]);
  const [snapshotName, setSnapshotName] = useState("");
  const [snapshotDescription, setSnapshotDescription] = useState("");
  const [historyRetention, setHistoryRetention] = useState(getProjectSnapshotRetention);
  const [previewingSnapshotId, setPreviewingSnapshotId] = useState<string | null>(null);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [compareSnapshotId, setCompareSnapshotId] = useState<string | null>(null);
  const [inspectSnapshotId, setInspectSnapshotId] = useState<string | null>(null);
  const [autoRun, setAutoRun] = useState(true);
  const [playgroundMode, setPlaygroundModeState] = useState(true);
  const [vibeMode, setVibeModeState] = useState(false);
  const [visualMode, setVisualMode] = useState(false), [visualVisited, setVisualVisited] = useState(false);
  const { floatingOpen, setFloatingOpen, floatingEnabled, agentSourceSelection, setAgentSourceSelection, visualAgentSelection, setVisualAgentSelection, floatingState, setFloatingState, floatingLauncher, closeFloating } = useFloatingAgent(activeProjectId, vibeMode);
  const [vibeVisited, setVibeVisited] = useState(false);
  useEffect(() => { if (vibeMode) setVibeVisited(true); }, [vibeMode]);
  useEffect(() => { setFeedbackView(visualMode ? "Visual Dev" : vibeMode ? "Vibe Code" : playgroundMode ? "Simple Dev" : "Pro Dev"); }, [vibeMode, playgroundMode, visualMode]);
  const [vibeStatus, setVibeStatus] = useState("Preview · workspace ready");
  const [defaultSimple, setDefaultSimpleState] = useState(false);
  const [advancedOnSmallScreens, setAdvancedOnSmallScreens] = useState(false);
  const [phoneViewport, setPhoneViewport] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [modeLoaded, setModeLoaded] = useState(false);
  const [resolvedViewProjectId, setResolvedViewProjectId] = useState<string | null>(null);
  const mobileFallbackProjectRef = useRef<string | null>(null);
  const handoffProjectRef = useRef<string | null>(null);
  const autoSave = true;
  const [formatOnSave, setFormatOnSave] = useState(true);
  const [formatOnPaste, setFormatOnPaste] = useState(true);
  const [debounceMs, setDebounceMs] = useState(400);
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(13);
  const [indentSize, setIndentSize] = useState(2);
  const [indentStyle, setIndentStyle] = useState<"spaces" | "tabs">("spaces");
  const [resolvedThemes, setResolvedThemes] = useState(() => applyThemePreferences(loadThemePreferences()));
  const editorTheme = resolvedThemes.editor;
  const setEditorTheme = useCallback((nextEditor: "dark" | "light") => {
    const updated = { ...loadThemePreferences(), editor: nextEditor }; saveThemePreferences(updated); setResolvedThemes(applyThemePreferences(updated));
  }, []);
  useEffect(() => {
    const onThemeChange = (e: Event) => setResolvedThemes((e as CustomEvent).detail ?? applyThemePreferences(loadThemePreferences()));
    window.addEventListener(THEME_CHANGE_EVENT, onThemeChange);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, onThemeChange);
  }, []);
  const lastPreviewProject = useRef<SandboxProject | null>(null);
  const [thumbnailRevision, setThumbnailRevision] = useState(0);
  const manuallyRunProject = useRef<SandboxProject | null>(null);
  const manualRunSequence = useRef(0);
  useEffect(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem("lycium.code-studio.playground.preferences.v1") ?? "{}");
      if (typeof prefs.defaultSimple === "boolean") setDefaultSimpleState(prefs.defaultSimple);
      if (typeof prefs.advancedOnSmallScreens === "boolean") setAdvancedOnSmallScreens(prefs.advancedOnSmallScreens);
      if (typeof prefs.formatOnSave === "boolean") setFormatOnSave(prefs.formatOnSave);
      if (typeof prefs.formatOnPaste === "boolean") setFormatOnPaste(prefs.formatOnPaste);
      if (typeof prefs.debounceMs === "number") setDebounceMs(Math.max(100, Math.min(5000, prefs.debounceMs)));
      if (typeof prefs.wordWrap === "boolean") setWordWrap(prefs.wordWrap);
      if ([12, 13, 14, 16].includes(prefs.fontSize)) setFontSize(prefs.fontSize);
      if (prefs.indentStyle === "tabs") setIndentStyle("tabs");
      if ([2, 4, 8].includes(prefs.indentSize)) setIndentSize(prefs.indentSize);
    } catch { /* use defaults */ }
    setModeLoaded(true);
  }, []);
  useEffect(() => {
    if (modeLoaded) localStorage.setItem("lycium.code-studio.playground.preferences.v1", JSON.stringify({ defaultSimple, advancedOnSmallScreens, autoSave, debounceMs, formatOnSave, formatOnPaste, wordWrap, fontSize, indentSize, indentStyle }));
  }, [modeLoaded, defaultSimple, advancedOnSmallScreens, autoSave, debounceMs, formatOnSave, formatOnPaste, wordWrap, fontSize, indentSize, indentStyle]);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setPhoneViewport(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => { setVisualMode(false); setVisualVisited(false); }, [activeProjectId, phoneViewport]);
  const setPlaygroundMode: React.Dispatch<React.SetStateAction<boolean>> = value => {
    handoffProjectRef.current = null;
    setVisualMode(false);
    setPlaygroundModeState(previous => {
      const next = typeof value === "function" ? value(previous) : value;
      try { localStorage.setItem("runium:view:" + activeProjectId, next ? "simple" : "advanced"); } catch { /* optional preference */ }
      return next;
    });
  };
  const setVibeMode: React.Dispatch<React.SetStateAction<boolean>> = value => {
    handoffProjectRef.current = null;
    if (value === true) setVisualMode(false);
    setVibeModeState(previous => {
      const next = typeof value === "function" ? value(previous) : value;
      try { if (next) localStorage.setItem("runium:view:" + activeProjectId, "vibe"); else if (localStorage.getItem("runium:view:" + activeProjectId) === "vibe") localStorage.setItem("runium:view:" + activeProjectId, playgroundMode ? "simple" : "advanced"); } catch { /* optional preference */ }
      return next;
    });
  };
  useEffect(() => {
    if (!modeLoaded || !projectsLoaded) return;
    const requested = new URLSearchParams(window.location.search).get("workspace");
    let choice: string | null = null;
    try { choice = localStorage.getItem("runium:view:" + activeProjectId); } catch { /* optional preference */ }
    if (hasWorkspaceVibeIntent(activeProjectId)) handoffProjectRef.current = activeProjectId;
    const selected = handoffProjectRef.current === activeProjectId ? "vibe" : requested === "ide" ? "advanced" : requested === "playground" ? "simple" : choice ?? (defaultSimple ? "simple" : "advanced");
    if (mobileFallbackProjectRef.current !== activeProjectId) mobileFallbackProjectRef.current = null;
    let available = selected;
    if (selected === "advanced" && phoneViewport && !advancedOnSmallScreens) {
      mobileFallbackProjectRef.current = activeProjectId;
      available = "simple";
    } else if (selected === "advanced" && !advancedOnSmallScreens && mobileFallbackProjectRef.current === activeProjectId) {
      available = "simple";
    } else if (advancedOnSmallScreens) mobileFallbackProjectRef.current = null;
    setVibeModeState(available === "vibe");
    setPlaygroundModeState(available === "simple");
    setResolvedViewProjectId(activeProjectId);
  }, [activeProjectId, modeLoaded, projectsLoaded, defaultSimple, phoneViewport, advancedOnSmallScreens]);
  const [clearOnRun, setClearOnRun] = useState(true);
  const [formatStatus, setFormatStatus] = useState("");
  const [viewport, setViewport] = useState<string>("100%");
  const [viewportHeight, setViewportHeight] = useState<string>("100%");
  const [previewDark, setPreviewDark] = useState(false);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const logsRef = useRef(logs);
  const [previewFailure, setPreviewFailure] = useState<PreviewFailureReport | null>(null);
  const previewFailureRef = useRef<PreviewFailureReport | null>(null);
  const previewFailureRunRef = useRef("");
  const previewMetaRef = useRef<{ project: SandboxProject; entry?: string; runId: string } | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [buildOutput, setBuildOutput] = useState<BuildOutputEntry[]>([]);
  const [buildState, setBuildState] = useState<"building" | "complete" | "failed" | "idle">("idle");
  const [selectedBuildEntries, setSelectedBuildEntries] = useState<string[]>([]);
  const [entryBuildResults, setEntryBuildResults] = useState<{ entry: string; status: string; durationMs: number; diagnostics: string[] }[]>([]);
  const [buildingEntries, setBuildingEntries] = useState(false);
  const [entryBuildNotice, setEntryBuildNotice] = useState("");
  const entryBuildController = useRef<AbortController | null>(null);
  useEffect(() => () => { entryBuildController.current?.abort(); }, []);
  const [inspectedBuildGraph, setInspectedBuildGraph] = useState<StudioBuildGraph | null>(null);
  const [resourceStates, setResourceStates] = useState<Record<string,string>>({});
  const [networkEntries, setNetworkEntries] = useState<{ method: string; url: string; status?: number; durationMs: number; contentType?: string; error?: string; time: string }[]>([]);
  const [performanceEntries, setPerformanceEntries] = useState<{ metric: string; name: string; durationMs: number; startMs: number }[]>([]);
  const [inspectionMode, setInspectionMode] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<Record<string, unknown> | null>(null);
  const [showCapabilities, setShowCapabilities] = useState(false);
  const agent = useRef(new CodeStudioAgent());
  const [, setAgentRevision] = useState(0);
  const publishDemoRef = useRef<((projectId?: string, title?: string) => Promise<{ artifactId: string; title: string; stages: number }>) | null>(null);
  const [lectureDemoStatus, setLectureDemoStatus] = useState("");
  const [pendingReview, setPendingReview] = useState<{ projectId: string; changes: { path: string; before: string; after: string }[]; source?: "agent" | "formatting" | "typescript"; title?: string } | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [syntaxDiagnostics, setSyntaxDiagnostics] = useState<{ fileId: string; fileName: string; line: number; message: string }[]>([]);
  const [projectDiagnostics, setProjectDiagnostics] = useState<ProjectLanguageDiagnostic[]>([]);
  const [typeDiagnostics, setTypeDiagnostics] = useState<TypeScriptDiagnostic[]>([]);
  const [languageLocations, setLanguageLocations] = useState<NonNullable<StudioLanguageResult["locations"]>>([]);
  const [languageServiceError, setLanguageServiceError] = useState("");
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  useEffect(() => {
    if (!previewFullscreen) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setPreviewFullscreen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [previewFullscreen]);
  const [runKey, setRunKey] = useState(0);
  const [runProject, setRunProject] = useState<SandboxProject | null>(() => projects[0]);
  const [previewStopped, setPreviewStoppedState] = useState(false);
  const previousPreviewStopped = useRef(previewStopped);
  const executionHistory = useRef(new CodeStudioExecutionHistory(MAX_PREVIEW_SESSION_MS, MAX_PREVIEW_SOURCE_BYTES));
  const executionId = useRef("");
  const previewStorageProjectId = useRef("");
  const previewStorageInstance = useRef("");
  const [previewStorageStatus, setPreviewStorageStatus] = useState<{ projectId: string; updates: number; failed: boolean } | null>(null);
  const [executions, setExecutions] = useState<CodeStudioExecution[]>([]);
  const refreshExecutions = useCallback(() => setExecutions(executionHistory.current.list()), []);
  const setPreviewStopped = useCallback((stopped: boolean, reason = "user stopped") => {
    if (stopped) { executionHistory.current.stop(reason); refreshExecutions(); }
    setPreviewStoppedState(stopped);
  }, [refreshExecutions]);
  const [srcDoc, setSrcDoc] = useState("about:blank");
  const [blobUrls, setBlobUrls] = useState<string[]>([]);
  const [previewPath, setPreviewPath] = useState("/");
  const [shared, setShared] = useState(false);
  const [openFileActionsId, setOpenFileActionsId] = useState<string | null>(null);
  const [fileMenuPosition, setFileMenuPosition] = useState({ top: 0, left: 0 });
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renamingFileStem, setRenamingFileStem] = useState("");
  const renamingFileStemInput = useRef<HTMLInputElement | null>(null);
  const [renamingFileExtensionId, setRenamingFileExtensionId] = useState<string | null>(null);
  const [renamingFileExtension, setRenamingFileExtension] = useState("");
  const [creatingFile, setCreatingFile] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [addMenuPosition, setAddMenuPosition] = useState({ top: 0, left: 0 });
  const [newFileName, setNewFileName] = useState("");
  const [newFolderName, setNewFolderName] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [collapsedExplorerSections, setCollapsedExplorerSections] = useState<Record<string, boolean>>({});
  const [showHiddenExplorerFiles, setShowHiddenExplorerFiles] = useState(true);
  const [addingPkg, setAddingPkg] = useState(false);
  const [packageResolution, setPackageResolution] = useState("");
  const [resolvingPackages, setResolvingPackages] = useState(false);
  const [packageSearch, setPackageSearch] = useState("");
  const [packageResults, setPackageResults] = useState<Awaited<ReturnType<typeof import("../../runtime/codeStudioBrowserPackages").discoverBrowserPackages>>>([]);
  const [newPkgName, setNewPkgName] = useState("");
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [sessionToken] = useState(() => crypto.randomUUID());
  const projectsRef = useRef(projects);
  const knownProjectsRef = useRef(new Map<string, SandboxProject | null>());
  const [fileLoadError, setFileLoadError] = useState("");
  const editorActiveFileIdsRef = useRef(new Map<string, string>());
  const loadProjectBodies = useProjectBodyLoading({ projectsRef, knownProjectsRef, editorActiveFileIdsRef, setProjects, eagerProjectId: vibeMode ? activeProjectId : undefined, reportError: setLectureDemoStatus });
  const pendingSince = useRef<number | null>(null);
  const [saveError, setSaveError] = useState("");
  const conflictRef = useRef(false);
  const flushConflictChoiceRef = useRef(false);
  const flushLocalRef = useRef<() => Promise<boolean>>(async () => false);
  const saveBaseline = () => [...knownProjectsRef.current.values()].filter((p): p is SandboxProject => p !== null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const fileUploadRef = useRef<HTMLInputElement>(null);
  const folderUploadRef = useRef<HTMLInputElement>(null);
  const archiveUploadRef = useRef<HTMLInputElement>(null);
  const [importController, setImportController] = useState<AbortController | null>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const addMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const recordPreviewFailure = useCallback((project: SandboxProject, entry: string | undefined, phase: PreviewFailureReport["phase"], options: {
    compilerErrors?: string[]; dependencyErrors?: string[]; exception?: string; message?: ConsoleEntry; runId?: string;
  }) => {
    const dependencies = inspectStudioDependencies(project);
    let report = makePreviewFailureReport(project, { selectedEntry: entry, phase,
      compilerErrors: options.compilerErrors, dependencyErrors: [...dependencies.errors, ...(options.dependencyErrors ?? [])],
      consoleMessages: [...logsRef.current, ...(options.message ? [options.message] : [])],
      runtimeExceptions: options.exception ? [options.exception] : [],
    });
    const previous = previewFailureRef.current;
    if (phase === "runtime" && options.runId && previewFailureRunRef.current === options.runId && previous?.phase === "runtime") {
      report = { ...report, id: previous.id, renderedIframe: previous.renderedIframe,
        dependencyErrors: [...new Set([...previous.dependencyErrors, ...report.dependencyErrors])].slice(-100),
        runtimeExceptions: [...previous.runtimeExceptions, ...report.runtimeExceptions].slice(-100) };
    }
    previewFailureRunRef.current = options.runId ?? "";
    previewFailureRef.current = report;
    setPreviewFailure(report);
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-diagnostics", token: sessionToken, requestId: report.id }, "*");
    return report;
  }, [sessionToken]);
  const fileActionsRef = useRef<HTMLDivElement>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const activeEditorInstanceRef = useRef<string | null>(null);
  const editorInstancesRef = useRef(new Set<string>());
  const pendingEditorFileRef = useRef<string | null>(null);
  const editorNavigationSequenceRef = useRef(0);
  const runtimeLimitRef = useRef<number | null>(null);
  const previewSourceMapRef = useRef<string | undefined>(undefined);
  const previewInlineSourcesRef = useRef<SandboxProject["inlineDocumentSources"]>(undefined);
  const inspectionRequestsRef = useRef(new Map<string, (result: Record<string, unknown>) => void>());
  const agentRuntimeRef = useRef({ activeProjectId, logs, networkEntries });
  projectsRef.current = projects;
  agentRuntimeRef.current = { activeProjectId, logs, networkEntries };
  useEffect(() => {
    if (!openFileActionsId) return;
    const closeOutside = (event: PointerEvent) => {
      if (!fileActionsRef.current?.contains(event.target as Node) && !fileMenuRef.current?.contains(event.target as Node)) setOpenFileActionsId(null);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenFileActionsId(null);
      fileActionsRef.current?.querySelector<HTMLButtonElement>(".cp-file-actions-trigger")?.focus();
    };
    const repositionMenu = (event: Event) => {
      if (event.type === "scroll" && event.target instanceof Element && !event.target.contains(fileActionsRef.current)) return;
      const trigger = fileActionsRef.current?.querySelector<HTMLButtonElement>(".cp-file-actions-trigger");
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = 160, height = openFileActionsId.startsWith("folder:") ? 205 : 140, gap = 4;
      setFileMenuPosition({ left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
        top: rect.bottom + gap + height <= window.innerHeight ? rect.bottom + gap : Math.max(8, rect.top - height - gap) });
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("scroll", repositionMenu, true);
    window.addEventListener("resize", repositionMenu);
    fileMenuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("scroll", repositionMenu, true);
      window.removeEventListener("resize", repositionMenu);
    };
  }, [openFileActionsId]);
  useEffect(() => {
    if (!showAddMenu) return;
    const menu = addMenuRef.current;
    const items = () => Array.from(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled), [role="menuitemcheckbox"]:not(:disabled)') ?? []);
    items()[0]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!addMenuTriggerRef.current?.contains(event.target as Node) && !menu?.contains(event.target as Node)) setShowAddMenu(false);
    };
    const handleMenuKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setShowAddMenu(false);
        addMenuTriggerRef.current?.focus();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      const enabledItems = items();
      if (enabledItems.length === 0) return;
      const current = enabledItems.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? enabledItems.length - 1
        : (current + (event.key === "ArrowDown" ? 1 : -1) + enabledItems.length) % enabledItems.length;
      event.preventDefault();
      enabledItems[next]?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", handleMenuKey);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", handleMenuKey);
    };
  }, [showAddMenu]);
  const inspectCurrentPreview = (selector?: string) => new Promise<Record<string, unknown>>((resolve, reject) => {
        const requestId = crypto.randomUUID();
        const timeout = window.setTimeout(() => { inspectionRequestsRef.current.delete(requestId); reject(new Error("Preview inspection timed out.")); }, 5000);
        inspectionRequestsRef.current.set(requestId, (result) => { window.clearTimeout(timeout); inspectionRequestsRef.current.delete(requestId); resolve(result); });
        iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-inspect", token: sessionToken, requestId, selector }, "*");
      });
  useEffect(() => {
    const api = {
      getCapabilities: () => CODE_STUDIO_CAPABILITIES,
      listProjects: () => projectsRef.current.map(({ id, name, files }) => ({ id, name, files: files.map(({ name: path }) => path) })),
      getProject: (projectId?: string) => {
        const project = projectsRef.current.find(item => item.id === (projectId ?? agentRuntimeRef.current.activeProjectId));
        if (project?.files.some(file => file.unloaded)) throw new Error("Load the full project before using project-wide agent tools.");
        return project ?? null;
      },
      readFile: (path: string, projectId?: string) => {
        const file = projectsRef.current.find(project => project.id === (projectId ?? agentRuntimeRef.current.activeProjectId))?.files.find(item => item.name === path);
        if (file?.unloaded) throw new Error("Open this file in the Explorer before reading it.");
        return file?.content ?? null;
      },
      proposeChanges: (changes: { path: string; content: string }[], projectId?: string) => {
        projectId ??= agentRuntimeRef.current.activeProjectId;
        const project = projectsRef.current.find((candidate) => candidate.id === projectId);
        if (!project) throw new Error("Project not found.");
        if (project.files.some(file => file.unloaded)) throw new Error("Load the full project before proposing changes.");
        if (changes.some((change) => !change.path.trim() || change.path.startsWith("/") || change.path.split(/[\\/]/).includes(".."))) throw new Error("Proposed paths must stay inside the project.");
        if (new Set(changes.map((change) => change.path)).size !== changes.length) throw new Error("A proposal cannot contain the same path more than once.");
        if (changes.some((change) => change.content.length > MAX_PREVIEW_SOURCE_BYTES)) throw new Error("A proposed file exceeds the 2 MiB source limit.");
        setReviewIndex(0);
        setPendingReview({ projectId, source: "agent", title: "Review AI changes", changes: changes.map(({ path, content }) => ({ path, before: project.files.find((file) => file.name === path)?.content ?? "", after: content })) });
        window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
        return { queuedForReview: changes.length };
      },
      runPreview: () => { if (nativeRef.current?.active) throw new Error("Native execution requires human authorization."); const project = projectsRef.current.find((candidate) => candidate.id === agentRuntimeRef.current.activeProjectId) ?? null; if (project?.files.some(file => file.unloaded)) throw new Error("Run the project in Studio to load its source first."); if (project) { logsRef.current = []; setLogs([]); setRunProject(project); setPreviewStopped(false); setRunKey((key) => key + 1); } return { started: Boolean(project) }; },
      inspectPreview: (selector?: string) => nativeRef.current?.active ? Promise.reject(new Error("Native previews are unavailable to agents.")) : inspectCurrentPreview(selector),
      getConsole: () => [...agentRuntimeRef.current.logs],
      getNetworkRequests: () => [...agentRuntimeRef.current.networkEntries],
      createLectureDemo: async (projectId?: string, title?: string) => {
        const project = projectsRef.current.find((candidate) => candidate.id === (projectId ?? agentRuntimeRef.current.activeProjectId));
        if (!project) throw new Error("Project not found.");
        await saveProjectSnapshot(project);
        const snapshots = await loadProjectSnapshots(project.id);
        const payload = buildCodeStudioLectureDemo(project, snapshots);
        const artifact = await publishArtifact({
          type: "code-studio-demo",
          title: title?.trim() || project.name,
          description: `Versioned code changes for ${project.name}. Insert this artifact into a Slideshow and attach steps to lecture sentences.`,
          payload,
          provenance: { applicationId: "code-playground", operation: "publish-lecture-demo" },
          sourceRef: { applicationId: "code-playground", artifactId: project.id, revision: String(snapshots[0]?.createdAt ?? Date.now()) },
        });
        setLectureDemoStatus(`Saved ${artifact.title} · ${payload.stages.length} steps · ${artifact.id.slice(0, 8)}`);
        return { artifactId: artifact.id, title: artifact.title, stages: payload.stages.length };
      },
    };
    publishDemoRef.current = api.createLectureDemo;
    const activeId = () => agentRuntimeRef.current.activeProjectId;
    const requirePermission = (permissions: Parameters<CodeStudioAgent["authorize"]>[1], requestedId = activeId()) => {
      if (requestedId !== activeId() || !agent.current.authorize(activeId(), permissions)) throw new Error("Permission denied for this project.");
    };
    const currentProject = () => {
      const project = projectsRef.current.find(item => item.id === activeId());
      if (!project) throw new Error("Project not found.");
      return project;
    };
    const updateProjectFromAgent = (project: SandboxProject) => {
      const next = projectsRef.current.map(item => item.id === project.id ? project : item);
      projectsRef.current = next;
      setProjects(next);
    };
    let activeTest: AbortController | null = null;
    const exposed = {
      getCapabilities: api.getCapabilities,
      getAgentManifest: () => structuredClone(CODE_STUDIO_AGENT_MANIFEST),
      invoke: async (operation: string, input: unknown) => {
        try {
          return await agent.current.invoke(operation, input, {
            project: currentProject, update: updateProjectFromAgent,
            ...studioAgentAdapters({ currentProject, isCurrent: id => activeId() === id, canDebug: id => agent.current.authorize(id, ["read", "execute"]),
              replaceProject: async (expected, next) => {
                if (currentProject() !== expected || !agent.current.authorize(expected.id, ["write"])) throw new Error("Project or permission changed.");
                await saveProjectSnapshot(expected);
                if (currentProject() !== expected || !agent.current.authorize(expected.id, ["write"])) throw new Error("Project or permission changed.");
                updateProjectFromAgent(next);
                setActiveFileId(next.files[0]!.id); setRunProject(next); setPreviewStopped(false); setRunKey(key => key + 1);
              },
            }),
            baseline: () => {
              const saved = knownProjectsRef.current.get(activeId());
              if (!saved) throw new Error("Save the project to establish a comparison baseline.");
              return saved;
            },
            run: () => { api.runPreview(); },
            diagnostics: () => analyzeCodeStudioProject(currentProject().files, browserPathForRoute("/code-studio/typescript-libs.json")),
            language: (path, offset, kind) => queryCodeStudioLanguage(studioLanguageFiles(currentProject()), path, offset, kind, browserPathForRoute("/code-studio/typescript-libs.json")),
            python: (path, test, signal) => {
              if (!pythonAgent.current) throw new Error("Python host unavailable.");
              if (!agent.current.authorize(currentProject().id, ["execute", "network"])) throw new Error("Python access changed.");
              return pythonAgent.current.run(currentProject(), path, test, signal);
            },
            test: async (path, id, signal) => {
              if (activeTest) throw new Error("A test execution is already active.");
              const controller = new AbortController(); activeTest = controller;
              const abort = () => controller.abort();
              if (signal?.aborted) controller.abort(); else signal?.addEventListener("abort", abort, { once: true });
              try { return await runStudioTests(currentProject(), path, controller.signal, id); }
              finally { signal?.removeEventListener("abort", abort); if (activeTest === controller) activeTest = null; }
            },
            stop: () => { activeTest?.abort(); setPreviewStopped(true, "agent stopped"); },
            executions: () => executionHistory.current.list().filter(item => item.projectId === activeId()),
            snapshot: async () => { await saveProjectSnapshot(currentProject()); return { saved: true }; },
            snapshots: async () => (await loadProjectSnapshots(activeId())).map(({ id, createdAt }) => ({ id, createdAt })),
            restore: async (id) => {
              const projectId = activeId();
              const snapshot = (await loadProjectSnapshots(projectId)).find(item => item.id === id);
              if (!snapshot || activeId() !== projectId) throw new Error("Snapshot unavailable.");
              updateProjectFromAgent(structuredClone(snapshot.project)); return { restored: id };
            },
          });
        } finally { setAgentRevision(value => value + 1); }
      },
      listProjects: () => { requirePermission(["read"]); return api.listProjects().filter(project => project.id === activeId()); },
      getProject: (id?: string) => { requirePermission(["read"], id); return structuredClone(api.getProject(id)); },
      readFile: (path: string, id?: string) => { requirePermission(["read"], id); return api.readFile(path, id); },
      proposeChanges: (changes: { path: string; content: string }[], id?: string) => { requirePermission(["write"], id); return api.proposeChanges(changes, id); },
      runPreview: () => { requirePermission(["execute", "network"]); return api.runPreview(); },
      inspectPreview: (selector?: string) => { requirePermission(["read"]); return api.inspectPreview(selector); },
      getConsole: () => { requirePermission(["read"]); return api.getConsole(); },
      getNetworkRequests: () => { requirePermission(["read"]); return api.getNetworkRequests(); },
      createLectureDemo: async (id?: string, title?: string) => { requirePermission(["write", "export"], id); return api.createLectureDemo(id, title); },
    };
    window.lyciumCodeStudio = exposed;
    return () => { activeTest?.abort(); if (window.lyciumCodeStudio === exposed) delete window.lyciumCodeStudio; publishDemoRef.current = null; };
  }, [sessionToken]);
  useEffect(() => {
    void (async () => {
      let hasSavedProjects = false;
      try {
        setLoadingProjectMetadata(await loadInitialProjectMetadata());
        const saved = await loadStudioProjects();
        hasSavedProjects = Boolean(saved?.length);
        if (saved?.length) {
          for (const project of saved) knownProjectsRef.current.set(project.id, snapshotProject(project));
          setProjects(saved);
          const lastId = localStorage.getItem("lycium.code-studio.active-project.v1");
          const restored = saved.find(project => project.id === lastId) ?? saved[0];
          setActiveProjectId(restored.id);
          const rememberedFileId = localStorage.getItem(`lycium.code-studio.active-file.v1:${restored.id}`);
          setActiveFileId(restored.files.find(file => file.id === rememberedFileId)?.id ?? restored.files[0]?.id ?? "html");
          if (restored.files.some(file => file.unloaded)) {
            setRunProject(null);
            setPreviewStopped(true);
          } else setRunProject(restored);
        }
      } catch {
        setStorageUnavailable(true);
        setSaveState("error");
      }
      const hash = window.location.hash;
      const query = new URLSearchParams(window.location.search);
      const demoId = query.get("demo");
      if (demoId) {
        try {
          const step = Number(query.get("step") ?? "0");
          const artifact = await getArtifact<unknown>(demoId, "code-studio-demo");
          if (!artifact?.payload || !Number.isInteger(step) || step < 0) throw new Error("Demo unavailable.");
          const project = demoStageProject(parseCodeStudioLectureDemo(artifact.payload), step, crypto.randomUUID());
          setProjects(current => [...current, project]);
          setActiveProjectId(project.id);
          setActiveFileId(project.files[0]?.id ?? "");
          setRunProject(project);
          setShowStartScreen(false);
          window.history.replaceState(null, "", window.location.pathname);
        } catch { setLectureDemoStatus("This demonstration could not be opened from local storage."); }
      }
      if (hash.startsWith("#code=")) {
        try {
          const decoded: unknown = decodeStudioShare(hash.slice(6));
          const candidate: Partial<SandboxProject> | undefined = Array.isArray(decoded) ? { files: decoded, packages: [] } : (decoded as { version?: number; project?: Partial<SandboxProject> }).version === 1 ? (decoded as { project?: Partial<SandboxProject> }).project : undefined;
          if (candidate && Array.isArray(candidate.files) && candidate.files.length && candidate.files.every(f => typeof f.name === "string" && typeof f.content === "string" && ["html", "css", "js"].includes(f.lang))) {
            setPendingShared({ ...candidate, id: crypto.randomUUID(), name: candidate.name || "Shared Sandbox", files: candidate.files, packages: Array.isArray(candidate.packages) ? candidate.packages : [] });
          } else setLectureDemoStatus("This shared project is invalid.");
        } catch { setLectureDemoStatus("This shared project link could not be read."); }
      }
      if (!hasSavedProjects && !hash.startsWith("#code=") && !demoId) setShowStartScreen(false);
      setProjectsLoaded(true);
    })();
  }, []);
  useEffect(() => {
    const leave = (event: Event) => {
      const detail = (event as CustomEvent<{ resolve: (allowed: boolean) => void; handled: () => void }>).detail;
      detail.handled();
      void (async () => {
        if (!projectsLoaded) { detail.resolve(true); return; }
        if (storageUnavailable) { await studioAlert("Local storage could not be opened. Export your project before leaving."); detail.resolve(false); return; }
        if (await flushLocalRef.current()) { detail.resolve(true); return; }
        await studioAlert("Could not save your changes. Stay in Studio and review the conflict or export a backup before leaving.");
        detail.resolve(false);
      })();
    };
    window.addEventListener("runium:leave-studio", leave);
    return () => window.removeEventListener("runium:leave-studio", leave);
  }, [projectsLoaded, autoSave, storageUnavailable]);
  useEffect(() => {
    if (!projectsLoaded) return;
    try { localStorage.setItem("lycium.code-studio.active-project.v1", activeProjectId); } catch { /* optional selection */ }
    recordLibraryActivity(activeProjectId, "opened");
    if (location.hash.startsWith("#/studio/")) history.replaceState(null, "", "#/studio/" + encodeURIComponent(activeProjectId));
  }, [projectsLoaded, activeProjectId]);
  useProjectBroadcast({ projectsLoaded, projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, setProjects, setActiveProjectId, setTabConflict });
  const flushLocal = useLocalProjectPersistence({
    projectsRef, knownProjectsRef, broadcastChannelRef, conflictRef, flushLocalRef,
    projectsLoaded, storageUnavailable, setSaveState, setSaveError, setTabConflict,
  });
  useEffect(() => {
    if (!projectsLoaded || storageUnavailable) return;
    const different = projects.some(project => !sameProject(project, knownProjectsRef.current.get(project.id) ?? undefined))
      || [...knownProjectsRef.current.values()].some(project => project && !projects.some(candidate => candidate.id === project.id));
    if (!different) { void flushLocal(); return; }
    pendingSince.current ??= Date.now();
    setSaveState("saving");
    // Debounce bursts, while bounding the loss window during continuous typing.
    const delay = Math.max(0, Math.min(250, 1500 - (Date.now() - pendingSince.current)));
    const timeout = window.setTimeout(() => {
      pendingSince.current = null;
      void flushLocal();
    }, delay);
    return () => window.clearTimeout(timeout);
  }, [projects, projectsLoaded, storageUnavailable, showStartScreen, flushLocal]);
  useConflictChoiceFlush(projects, flushConflictChoiceRef, flushLocalRef);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden") void flushLocal(); };
    const warn = (event: BeforeUnloadEvent) => {
      const dirty = projectsRef.current.some(project => !sameProject(project, knownProjectsRef.current.get(project.id) ?? undefined));
      if (dirty) { event.preventDefault(); event.returnValue = ""; }
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("beforeunload", warn);
    };
  }, [flushLocal]);
  useEffect(() => {
    void loadProjectSnapshots(activeProjectId).then(setSnapshots).catch(() => setSaveState("error"));
  }, [activeProjectId]);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "diagnostics-html") {
        const report = previewFailureRef.current;
        if (report && report.id === e.data.requestId && typeof e.data.html === "string") {
          const next = { ...report, renderedIframe: { html: e.data.html.slice(0, 65536), previousPreview: report.phase !== "runtime" } };
          previewFailureRef.current = next; setPreviewFailure(next);
        }
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "storage") {
        if (e.data.projectId === previewStorageProjectId.current && e.data.instanceId === previewStorageInstance.current && e.data.values && typeof e.data.values === "object") {
          const instanceId = e.data.instanceId;
          const acknowledge = (ok: boolean, conflict = false) => {
            if (instanceId !== previewStorageInstance.current) return;
            iframeRef.current?.contentWindow?.postMessage({
              type: "lycium-preview-storage-result", token: sessionToken, instanceId, runtimeNonce: e.data.runtimeNonce, revision: e.data.revision, ok, conflict
            }, "*");
          };
          void (async () => { try {
            await commitStudioPreviewStorage(e.data.projectId, e.data.values, e.data.base);
            acknowledge(true);
            setPreviewStorageStatus(previous => ({ projectId: e.data.projectId, updates: previous && previous.projectId === e.data.projectId ? previous.updates + 1 : 1, failed: false }));
          } catch (error) {
            acknowledge(false, error instanceof PreviewStorageConflictError);
            setPreviewStorageStatus(previous => ({ projectId: e.data.projectId, updates: previous && previous.projectId === e.data.projectId ? previous.updates : 0, failed: true }));
            setLogs(previous => [...previous.slice(-49), { level: "warn", text: error instanceof Error ? error.message : "Preview storage could not be saved.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
          } })();
        }
      } else if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "navigation") {
        setPreviewPath(e.data.path || "/");
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "document-navigation") {
        const path = typeof e.data.path === "string" ? e.data.path : "";
        const project = runProject;
        const document = project?.files.find(file => file.name === path && file.lang === "html" && !file.content.startsWith("data:"));
        if (project && document) {
          setRunProject({ ...project, previewDocument: document.name });
          setRunKey(key => key + 1);
        } else {
          setLogs(previous => [...previous.slice(-199), { level: "error", text: "Preview document not found: " + path, time: new Date().toLocaleTimeString() }]);
        }
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "resource-status") {
        if (typeof e.data.id === "string" && ["loaded","failed"].includes(e.data.state)) setResourceStates(old => ({ ...old, [e.data.id]: e.data.state }));
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "performance") {
        const { metric, name, durationMs, startMs } = e.data;
        if (typeof metric === "string" && typeof name === "string" && Number.isFinite(durationMs) && Number.isFinite(startMs)) {
          setPerformanceEntries(previous => [...previous.slice(-99), { metric: metric.slice(0, 40), name: name.slice(0, 300), durationMs, startMs }]);
        }
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "network") {
        setNetworkEntries((previous) => [...previous.slice(-99), { method: String(e.data.method ?? "GET"), url: String(e.data.url ?? ""), status: Number(e.data.status) || undefined, durationMs: Number(e.data.durationMs) || 0, contentType: e.data.contentType ? String(e.data.contentType) : undefined, error: e.data.error ? String(e.data.error) : undefined, time: new Date().toLocaleTimeString([], { hour12: false }) }]);
      } else if (e.data?.source === "lycium-playground" && e.data.token === sessionToken && e.data.type === "inspection") {
        const result = e.data.result as Record<string, unknown>;
        setInspectionResult(result);
        if (e.data.requestId) inspectionRequestsRef.current.get(String(e.data.requestId))?.(result);
        if (!e.data.requestId) setInspectionMode(false);
      } else if (e.data && e.data.source === "lycium-playground" && e.data.token === sessionToken) {
        const time = new Date().toLocaleTimeString([], { hour12: false });
        const sourceMatch = String(e.data.fileName ?? "").match(/lycium-sandbox\/(.+)$/);
        const generatedFileName = sourceMatch ? decodeURIComponent(sourceMatch[1]) : undefined;
        const mapped = e.data.level === "error" && e.data.line && String(e.data.fileName ?? "") === "__lycium_bundle.js"
          ? mapCompiledSourceLocation(previewSourceMapRef.current, Number(e.data.line), Number(e.data.column) || 1, previewInlineSourcesRef.current)
          : null;
        const rawText = String(e.data.text ?? "").slice(0, 16000);
        const readable = e.data.exception ? readablePreviewException(rawText, String(e.data.fileName ?? ""), typeof e.data.message === "string" ? e.data.message : undefined) : { text: rawText, fileName: undefined };
        const fileName = mapped?.fileName ?? generatedFileName ?? readable.fileName;
        const entry: ConsoleEntry = { level: e.data.level === "error" || e.data.level === "warn" || e.data.level === "info" || e.data.level === "debug" ? e.data.level : "log", text: readable.text, line: mapped?.line ?? e.data.line, column: mapped?.column ?? (fileName ? e.data.column : undefined), fileName, time };
        logsRef.current = [...logsRef.current.slice(-49), entry];
        if (entry.level === "error") entry.frames = studioStackFrames(entry.text, (line, column) => mapCompiledSourceLocation(previewSourceMapRef.current, line, column, previewInlineSourcesRef.current));
        if (entry.level === "error") setPreviewError(entry.text);
        if (entry.level === "error" && previewMetaRef.current) {
          const meta = previewMetaRef.current;
          recordPreviewFailure(meta.project, meta.entry, "runtime", { runId: meta.runId,
            exception: e.data.exception ? entry.text : undefined,
            dependencyErrors: /resource failed|failed to (?:fetch|load|resolve)|module|import/i.test(entry.text) ? [entry.text] : [] });
        }
        executionHistory.current.append(entry);
        refreshExecutions();
        setLogs((prev) => [...prev.slice(-49), entry]);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sessionToken, runProject, recordPreviewFailure]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && (event.key === "ArrowLeft" || event.key === "ArrowRight") && navigationActionsRef.current(event.key === "ArrowLeft" ? -1 : 1)) { event.preventDefault(); return; }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        quickOpenReturnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setQuickOpen(true);
        setQuickOpenQuery("");
        setQuickOpenMode(event.shiftKey ? "commands" : "files");
        setQuickOpenIndex(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const askVibe = async (fileId: string, kind: VibeContextKind, label: string, excerpt: string, revision?: string) => {
    const ref = await createVibeContextReference(projectsRef.current.find(p => p.id === activeProject.id) ?? activeProject, fileId, kind, label, excerpt, revision).catch(() => null);
    if (!ref || agentRuntimeRef.current.activeProjectId !== activeProject.id) { setLectureDemoStatus("Source context is unavailable or the project changed."); return; }
    queueVibeContext(ref); setVibeMode(true);
  };
  const nativeRuntime = useNativeRuntime(activeProject, fn => updateProject(fn), () => saveSnapshot("Before native synchronization", "Native workspace changes"));
  nativeRef.current = nativeRuntime;
  const openStandalonePreview = useDetachedPreview(
    previewingSnapshotId && runProject?.id === activeProject.id ? runProject : activeProject,
    autoRun, runKey, debounceMs,
  );
  const files = activeProject.files;
  useEffect(() => { agent.current.observeProject(activeProject); }, [activeProject]);
  const saveNow = useCallback(async () => flushLocal(), [flushLocal]);
  useEffect(() => {
    const handleSave = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault(); void saveNow();
        if (formatOnSave) {
          const project = projectsRef.current.find(item => item.id === agentRuntimeRef.current.activeProjectId);
          const fileId = activeEditorFileIdRef.current ?? activeFileId;
          if (project && fileId) window.dispatchEvent(new CustomEvent("lycium-code-studio-format-request", {
            detail: { fileId: `${project.id}:file:${fileId}`, projectFiles: project.files },
          }));
        }
      }
    };
    window.addEventListener("keydown", handleSave);
    return () => window.removeEventListener("keydown", handleSave);
  }, [saveNow, formatOnSave, activeFileId]);
  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  useEffect(() => {
    setFileLoadError("");
    if (!projectsLoaded || !activeFile?.unloaded) return;
    let cancelled = false;
    void loadProjectBodies(activeProject.id, activeFile.id).catch(error => {
      if (!cancelled) setFileLoadError(error instanceof Error ? error.message : "Could not load file.");
    });
    return () => { cancelled = true; };
  }, [projectsLoaded, activeProject.id, activeFile?.id, activeFile?.unloaded, loadProjectBodies]);
  const activeEditorFileIdRef = useRef<string | null>(null);
  useEffect(() => {
    activeEditorFileIdRef.current = activeFile.id;
  }, [activeProjectId, activeFile.id]);
  const savedProject = knownProjectsRef.current.get(activeProject.id);
  const savedFiles = React.useMemo(() => new Map(savedProject?.files.map(file => [file.id, file])), [savedProject]);
  const explorerIndex = React.useMemo(() => indexExplorerFiles(files), [files]);
  const isFileDirty = (file: SandboxProject["files"][number]) => {
    const savedFile = savedFiles.get(file.id);
    return !savedFile || savedFile.name !== file.name || savedFile.content !== file.content;
  };
  useEffect(() => {
    if (activeProject.files.some(file => file.unloaded)) return;
    const projectFiles = activeProject.files;
    // Results from the previous revision must not navigate into newly edited source.
    setProjectDiagnostics([]);
    setTypeDiagnostics([]);
    const controller = new AbortController();
    const importDiagnostics = analyzeProjectImportsAsync(projectFiles, controller.signal).catch(() => []);
    void importDiagnostics.then(diagnostics => { if (!controller.signal.aborted) setProjectDiagnostics(diagnostics); });
    const hasCode = projectFiles.some((file) => /\.[cm]?[jt]sx?$/.test(file.name) && !file.content.startsWith("data:"));
    const hasTypeScript = projectFiles.some((file) => /\.(?:ts|tsx|mts|cts)$/i.test(file.name) && !file.content.startsWith("data:"));
    const isSimpleJavaScriptProject = playgroundMode && !vibeMode && !hasTypeScript;
    const shouldAnalyzeProject = hasCode && !isSimpleJavaScriptProject;
    let cancelled = false;
    const languageFiles = studioLanguageFiles(activeProject);
    const lintTimeout = window.setTimeout(() => {
      void import("./codeStudioFormatting").then(({ lintJavaScriptProject, lintPythonProject }) => Promise.all([lintProjectFiles(activeProject), hasTypeScript ? lintCodeStudioProject(languageFiles) : Promise.resolve([]), lintJavaScriptProject(projectFiles), lintPythonProject(projectFiles), lintStyleProject(projectFiles), lintSqlProject(projectFiles)]))
        .then(async ([localLint, scriptLint, eslintLint, pythonLint, styleLint, sqlLint]) => {
          const importDiags = await importDiagnostics;
          if (cancelled) return;
          const lintDiags: ProjectLanguageDiagnostic[] = [...localLint, ...scriptLint, ...eslintLint, ...pythonLint, ...styleLint, ...sqlLint].map(d => {
            const file = projectFiles.find(f => f.name === d.file);
            return { fileId: file?.id ?? d.file, fileName: d.file, line: d.line, column: d.column, severity: d.severity, message: `[${d.rule}] ${d.message}` };
          });
          setProjectDiagnostics([...importDiags, ...lintDiags]);
        })
        .catch(() => undefined);
    }, 250);
    if (!shouldAnalyzeProject) {
      setTypeDiagnostics([]); setLanguageServiceError("");
      return () => { cancelled = true; controller.abort(); window.clearTimeout(lintTimeout); };
    }
    const typeTimeout = window.setTimeout(() => {
      void analyzeCodeStudioProject(languageFiles, browserPathForRoute("/code-studio/typescript-libs.json"))
        .then((diagnostics) => { if (!cancelled) { setTypeDiagnostics(diagnostics); setLanguageServiceError(""); } })
        .catch((error: unknown) => { if (!cancelled) setLanguageServiceError(error instanceof Error ? error.message : "Type checking could not start."); });
    }, 500);
    return () => { cancelled = true; controller.abort(); window.clearTimeout(lintTimeout); window.clearTimeout(typeTimeout); };
  }, [activeProject.files, activeProject.browserTypeFiles, activeProject.packages, playgroundMode, vibeMode]);
  const updateProject = (updater: (p: SandboxProject) => SandboxProject) => {
    const capture = pendingUndoCapture.current;
    pendingUndoCapture.current = false;
    const capturedNext = capture ? updater(activeProject) : null;
    if (capturedNext) setUndoProject({ before: structuredClone(activeProject), after: structuredClone(capturedNext) });
    setProjects((prev) => prev.map((p) => {
      if (p.id !== activeProject.id) return p;
      const next = capturedNext ?? updater(p);
      const manifest = (project: SandboxProject) => project.files.find(file => file.name === "package.json")?.content;
      return manifest(p) !== manifest(next) || JSON.stringify(p.packages) !== JSON.stringify(next.packages)
        ? { ...next, browserPackageLock: undefined, browserTypeFiles: undefined } : next;
    }));
  };
  useEffect(() => {
    const wasStopped = previousPreviewStopped.current;
    previousPreviewStopped.current = previewStopped;
    if (!autoRun || pendingShared || previewStopped || wasStopped || activeProject.files.some(file => file.unloaded)) return;
    const t = setTimeout(() => {
      // A manual run already includes these edits. A pending auto-run must not
      // replace its iframe while the application is handling user input.
      const comparable = (project: SandboxProject) => JSON.stringify({ ...project, previewDocument: undefined });
      if (manuallyRunProject.current && comparable(manuallyRunProject.current) === comparable(activeProject)) return;
      manuallyRunProject.current = null;
      const runSequence = manualRunSequence.current;
      const superseded = () => cancelledStyleUpdate || runSequence !== manualRunSequence.current;
      const previous = lastPreviewProject.current;
      const cssOnly = isStudioStyleOnlyUpdate(previous, activeProject);
      if (isStudioHotUpdate(previous, activeProject) && iframeRef.current?.contentWindow) {
        const frame = iframeRef.current.contentWindow;
        void (async () => {
          try {
            const compiled = await compileSandboxProject(await preparePlaygroundProject(activeProject));
            if (superseded()) return;
            const entry = compiled.files.find(file => file.name === compiled.entryFile);
            if (!entry) throw new Error("Missing hot entry.");
            const id = crypto.randomUUID();
            const accepted = await new Promise<boolean>(resolve => {
              const finish = (ok: boolean) => { clearTimeout(timeout); window.removeEventListener("message", receive); resolve(ok); };
              const receive = (event: MessageEvent) => { if (event.source === frame && event.data?.token === sessionToken && event.data?.type === "hot-result" && event.data.id === id) finish(event.data.ok === true); };
              const timeout = window.setTimeout(() => finish(false), 5000);
              window.addEventListener("message", receive);
              frame.postMessage({ type: "lycium-preview-hot", token: sessionToken, id, code: entry.content }, "*");
            });
            if (superseded()) return;
            if (accepted) {
              lastPreviewProject.current = structuredClone(activeProject);
              if (previewMetaRef.current) previewMetaRef.current = { ...previewMetaRef.current, project: activeProject };
              setThumbnailRevision(value => value + 1);
            } else setRunProject(activeProject);
          } catch (error) { if (!superseded()) setPreviewError(error instanceof Error ? error.message : "Hot build failed."); }
        })();
      } else if (cssOnly && iframeRef.current?.contentWindow) {
        // Compile styles through the same pipeline as a full preview, including imported CSS.
        void preparePlaygroundProject(activeProject).then(project => compileSandboxProject(project)).then(compiled => {
          if (superseded()) return;
          const css = studioPreviewCss(compiled);
          iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-style", token: sessionToken, css }, "*");
          lastPreviewProject.current = structuredClone(activeProject);
          if (previewMetaRef.current) previewMetaRef.current = { ...previewMetaRef.current, project: activeProject };
          setThumbnailRevision(value => value + 1);
        }).catch(error => { if (!superseded()) setPreviewError(error instanceof Error ? error.message : "Style update failed."); });
      } else {
        setRunProject(activeProject);
      }
    }, debounceMs);
    let cancelledStyleUpdate = false;
    return () => { cancelledStyleUpdate = true; clearTimeout(t); };
  }, [activeProject, autoRun, pendingShared, debounceMs, previewStopped, sessionToken]);
  const previewProject = runProject ?? activeProject;
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const startedAt = performance.now();
    previewStorageProjectId.current = previewProject.id;
    const id = executionHistory.current.start(previewProject);
    executionId.current = id;
    refreshExecutions();
    const addBuildOutput = (entry: BuildOutputEntry) => setBuildOutput((previous) => [...previous.slice(-199), entry]);
    const timestamp = () => new Date().toLocaleTimeString([], { hour12: false });
    setPreviewError("");
    setBuildState("building");
    addBuildOutput({ level: "info", text: `Building ${previewProject.name} (${previewProject.files.length} files)…`, time: timestamp() });
    void (async () => {
      let phase: "prepare" | "compile" = "prepare";
      try {
        checkStudioPreviewBudget(previewProject);
        const preparedProject = await preparePlaygroundProject(previewProject, { signal: controller.signal });
        phase = "compile";
        const compiledProject = await compileSandboxProject(preparedProject, undefined, controller.signal);
        previewSourceMapRef.current = compiledProject.sourceMapBase64;
        previewInlineSourcesRef.current = compiledProject.inlineDocumentSources;
        const instanceId = crypto.randomUUID();
        const generated = buildSandboxedSrcDoc(compiledProject, sessionToken, { projectId: previewProject.id, values: readStudioPreviewStorage(previewProject.id), instanceId });
        if (cancelled) { generated.blobUrls.forEach((url) => URL.revokeObjectURL(url)); return; }
        previewStorageInstance.current = instanceId;
        previewMetaRef.current = { project: previewProject, entry: compiledProject.entryFile ?? selectStudioEntry(previewProject)?.name, runId: id };
        lastPreviewProject.current = structuredClone(previewProject);
        // A manual rerun must reload even identical source, but must not mount
        // the previous document while the replacement is still compiling.
        setSrcDoc(generated.srcDoc + `<!-- execution ${id} -->`);
        setBlobUrls(generated.blobUrls);
        setNetworkEntries([]);
        setPerformanceEntries([]);
        setResourceStates({});
        setInspectionResult(null);
        executionHistory.current.transition(id, "ready");
        refreshExecutions();
        setBuildState("complete");
        addBuildOutput({ level: "info", text: `Build completed in ${Math.round(performance.now() - startedAt)} ms.`, time: timestamp() });
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "Could not compile this project for the browser preview.";
        previewSourceMapRef.current = undefined;
        previewInlineSourcesRef.current = undefined;
        const location = message.match(/(?:^|\n)([^:\n]+\.(?:[cm]?[jt]sx?|css|scss|sass|less|styl)):(\d+):/);
        const diagnostics = studioBuildDiagnostics(error);
        const messages = diagnostics.map(diagnostic => diagnostic.message);
        const resolutionErrors = messages.filter(text => /dependenc|cannot resolve|undeclared|could not resolve|module|import/i.test(text));
        recordPreviewFailure(previewProject, selectStudioEntry(previewProject)?.name, phase, {
          compilerErrors: messages,
          dependencyErrors: resolutionErrors,
          message: { level: "error", text: message, time: timestamp() },
        });
        for (const diagnostic of diagnostics) {
          const fileName = diagnostic.file?.replace(/^lycium-project:/, "");
          const knownFile = previewProject.files.some(file => file.name === fileName) ? fileName : location?.[1];
          addBuildOutput({ level: "error", text: diagnostic.message, time: timestamp(), fileName: knownFile,
            line: knownFile ? diagnostic.line ?? (location ? Number(location[2]) : undefined) : undefined });
        }
        executionHistory.current.transition(id, "failed", message);
        refreshExecutions();
        setBuildState("failed");
        const hasPreviousPreview = Boolean(srcDoc && srcDoc !== "about:blank");
        setPreviewError(hasPreviousPreview ? `Stale preview · ${message}` : message);
        setLogs((previous) => [...previous.slice(-49), {
          level: "error",
          text: message,
          fileName: location?.[1],
          line: location ? Number(location[2]) : undefined,
          time: new Date().toLocaleTimeString([], { hour12: false }),
        }]);
        if (!hasPreviousPreview) setPreviewStopped(true);
      }
    })();
    return () => { cancelled = true; controller.abort(); };
  }, [previewProject, runKey, sessionToken, refreshExecutions, setPreviewStopped, recordPreviewFailure]);
  useEffect(() => {
    if (previewStopped || !srcDoc || srcDoc === "about:blank") return;
    runtimeLimitRef.current = window.setTimeout(() => {
      setPreviewStopped(true, "duration limit");
      setLogs((previous) => [...previous.slice(-49), { level: "warn", text: "Preview stopped after its 30-minute session limit. Run it again to continue.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
    }, executionHistory.current.remainingMs(executionId.current));
    return () => { if (runtimeLimitRef.current !== null) window.clearTimeout(runtimeLimitRef.current); };
  }, [runKey, srcDoc, previewStopped]);
  useEffect(() => {
    return () => {
      blobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [blobUrls]);
  useEffect(() => () => { readOnlySharePreview?.blobUrls.forEach((url) => URL.revokeObjectURL(url)); }, [readOnlySharePreview]);
  const registerEditor = useCallback((instanceId: string, fileId: string) => {
    editorInstancesRef.current.add(instanceId);
    editorActiveFileIdsRef.current.set(instanceId, fileId);
    void loadProjectBodies(agentRuntimeRef.current.activeProjectId, fileId).catch(error => setFileLoadError(String(error)));
    activeEditorInstanceRef.current ??= instanceId;
    if (pendingEditorFileRef.current) {
      setEditorNavigation({ sequence: ++editorNavigationSequenceRef.current, fileId: pendingEditorFileRef.current, targetInstanceId: instanceId });
      pendingEditorFileRef.current = null;
    }
  }, [loadProjectBodies]);
  const unregisterEditor = useCallback((instanceId: string) => {
    editorInstancesRef.current.delete(instanceId);
    editorActiveFileIdsRef.current.delete(instanceId);
    if (activeEditorInstanceRef.current === instanceId) activeEditorInstanceRef.current = editorInstancesRef.current.values().next().value ?? null;
  }, []);
  const focusEditor = useCallback((instanceId: string) => { activeEditorInstanceRef.current = instanceId; }, []);
  const recordEditorGroup = useCallback((instanceId: string, fileId: string) => {
    editorActiveFileIdsRef.current.set(instanceId, fileId);
    void loadProjectBodies(agentRuntimeRef.current.activeProjectId, fileId).catch(error => setFileLoadError(String(error)));
  }, [loadProjectBodies]);
  const workbenchHistory = useRef(new Map<string, WorkbenchHistory>());
  const { symbolOrigin, lastEdits, jumpToSymbol, currentLocation, locationCommands, locationUnavailable } = useWorkspaceLocations({
    projectId: activeProjectId, files, activeFile, cursor, openFile: id => openFile(id), select: setSearchSelection,
  });
  const navigationHistory = workbenchHistory.current.get(activeProjectId) ?? new WorkbenchHistory();
  workbenchHistory.current.set(activeProjectId, navigationHistory); navigationHistory.initialize(activeFile.id);
  const selectFile = (fileId: string) => {
    void loadProjectBodies(activeProjectId, fileId).catch(error => setFileLoadError(String(error)));
    navigationHistory.record(fileId);
    recordWorkbenchRecent(activeProjectId, "files", fileId);
    activeEditorFileIdRef.current = fileId;
    setActiveFileId(fileId);
    const name = files.find(file => file.id === fileId)?.name;
    if (name) {
      const parts = name.split("/");
      if (isHiddenExplorerPath(name)) setShowHiddenExplorerFiles(true);
      setCollapsedFolders(current => {
        const next = { ...current };
        for (let i = 1; i < parts.length; i++) delete next[parts.slice(0, i).join("/")];
        return next;
      });
      setCollapsedExplorerSections(current => {
        const next = { ...current };
        delete next.root;
        delete next[explorerFileSection(parts[0]!)];
        return next;
      });
    }
    try { localStorage.setItem(`lycium.code-studio.active-file.v1:${activeProjectId}`, fileId); } catch { /* optional workspace preference */ }
  };
  const selectEditorFile = useCallback((instanceId: string, fileId: string) => {
    activeEditorInstanceRef.current = instanceId;
    editorActiveFileIdsRef.current.set(instanceId, fileId);
    selectFile(fileId);
  }, [activeProjectId]);
  useRestoreWorkspaceEditor(vibeMode ? "vibe" : playgroundMode ? "simple" : "pro", activeProjectId, () => {
    const targetInstanceId = activeEditorInstanceRef.current ?? editorInstancesRef.current.values().next().value;
    const fileId = activeEditorFileIdRef.current;
    if (!fileId) return;
    if (targetInstanceId) setEditorNavigation({ sequence: ++editorNavigationSequenceRef.current, fileId, targetInstanceId });
    else pendingEditorFileRef.current = fileId;
  });
  const openFile = (id: string) => {
    selectFile(id);
    const targetInstanceId = activeEditorInstanceRef.current ?? editorInstancesRef.current.values().next().value;
    if (targetInstanceId) {
      setEditorNavigation({ sequence: ++editorNavigationSequenceRef.current, fileId: id, targetInstanceId, focus: true });
    } else if (!playgroundMode && !vibeMode) {
      pendingEditorFileRef.current = id;
    }
    if (!playgroundMode && !vibeMode) {
      window.dispatchEvent(new CustomEvent("runium-reveal-editor", { detail: targetInstanceId }));
    }
  };
  navigationActionsRef.current = direction => { const id = navigationHistory.move(direction); if (!id || !files.some(file => file.id === id)) return false; openFile(id); return true; };
  const triggerRun = async () => {
    if (nativeRef.current?.active) { setShowProjectSettings(true); return; }
    if (clearOnRun) { logsRef.current = []; setLogs([]); }
    let latest: SandboxProject;
    try { latest = await loadProjectBodies(activeProject.id); }
    catch (error) { await studioAlert(error instanceof Error ? error.message : "Could not load project."); return; }
    manuallyRunProject.current = structuredClone(latest);
    manualRunSequence.current++;
    const selectedPage = runProject?.id === latest.id ? runProject.previewDocument : undefined;
    const selectedId = runProject?.files.find(file => file.name === selectedPage)?.id;
    const currentPage = latest.files.find(file => file.id === selectedId && file.lang === "html");
    setRunProject({ ...latest, previewDocument: currentPage?.name ?? latest.previewDocument });
    setPreviewStopped(false);
    setRunKey((k) => k + 1);
    setPreviewPath("/");
  };
  const createStarterProject = (preset: string) => {
    const project = preset === "blank" ? { ...makeProject("Untitled Project"), files: [{ id: "html", name: "index.html", lang: "html" as const, content: "" }, { id: "css", name: "styles.css", lang: "css" as const, content: "" }, { id: "js", name: "script.js", lang: "js" as const, content: "" }] } : makeProject("Untitled Project", preset);
    setProjects((current) => current.length === 1 && current[0].name === "My Sandbox" ? [project] : [...current, project]);
    setActiveProjectId(project.id);
    setActiveFileId(project.files[0]?.id ?? "");
    setRunProject(project);
    setPreviewStopped(false);
    setShowStartScreen(false);
  };
  const openProjectCopy = (source: SandboxProject) => {
    const copy = { ...structuredClone(source), id: crypto.randomUUID() };
    setProjects(current => [...current, copy]);
    setActiveProjectId(copy.id);
    setActiveFileId(copy.files[0]?.id ?? "html");
    setRunProject(copy); setPreviewStopped(false); setShowStartScreen(false);
  };
  const saveAsTemplate = async () => {
    const name = await studioPrompt("Template name:", activeProject.name);
    if (!name?.trim()) return;
    const full = await loadProjectBodies(activeProject.id);
    const next = [...userTemplates, { ...structuredClone(full), name: name.trim() }];
    try { localStorage.setItem("lycium.code-studio.templates.v1", JSON.stringify(next)); setUserTemplates(next); }
    catch { setLectureDemoStatus("Template storage is full. Export the project instead."); }
  };
  const loadProjectTemplate = (presetKey: string) => {
    const template = PRESETS[presetKey];
    if (!template) return;
    const nextProject = { ...makeProject(activeProject.name, presetKey), id: activeProject.id };
    manuallyRunProject.current = nextProject; manualRunSequence.current++;
    updateProject(() => nextProject);
    setActiveFileId(nextProject.files[0]?.id ?? "");
    setRunProject(nextProject);
    setPreviewStopped(false);
    setRunKey((key) => key + 1);
    setShowProjectMenu(false);
  };
  const navigatePreview = (path: string) => {
    const target = path.trim() || "/";
    const documentPath = target.split(/[?#]/, 1)[0].replace(/^\/+/, "");
    const page = runProject?.files.find(file => file.lang === "html" && file.name === (documentPath || "index.html"));
    if (page && runProject && page.name !== runProject.previewDocument) {
      setRunProject({ ...runProject, previewDocument: page.name });
      setRunKey(key => key + 1);
      setPreviewPath("/" + page.name);
      return;
    }
    setPreviewPath(target.startsWith("/") || target.startsWith("#") ? target : `/${target}`);
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-preview-navigate", token: sessionToken, path: target.startsWith("/") || target.startsWith("#") ? target : `/${target}` }, "*");
  };
  const requestFormat = (selectionOnly = false, fileId = activeEditorFileIdRef.current ?? activeFile.id) => {
    const project = projectsRef.current.find((candidate) => candidate.id === activeProjectId) ?? activeProject;
    const file = project.files.find((candidate) => candidate.id === fileId);
    if (!file || file.content.startsWith("data:")) return;
    setFormatStatus("Formatting…");
    window.dispatchEvent(new CustomEvent("lycium-code-studio-format-request", {
      detail: { fileId: `${project.id}:file:${file.id}`, selectionOnly, projectFiles: project.files },
    }));
  };
  useEffect(() => {
    const onFormatShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey || event.key.toLowerCase() !== "f") return;
      const target = event.target;
      if (!(target instanceof Element) || !target.closest(".cm-content")) return;
      event.preventDefault();
      event.stopPropagation();
      requestFormat();
    };
    window.addEventListener("keydown", onFormatShortcut, true);
    return () => window.removeEventListener("keydown", onFormatShortcut, true);
  }, [requestFormat]);
  const formatProjectWithPreview = async () => {
    setFormatStatus("Preparing project formatting preview…");
    try {
      const target = projectsRef.current.find(project => project.id === activeProject.id);
      if (!target) { setFormatStatus("Project is no longer available."); return; }
      const result = await formatFileContents(target.files, target.files, target);
      if (!result.changes.length) {
        setFormatStatus(result.errors.length ? `No files formatted: ${result.errors.slice(0, 3).join(" · ")}` : "Project is already formatted.");
        return;
      }
      const latest = projectsRef.current.find(project => project.id === target.id);
      if (!latest || !sameProjectFileSnapshot(latest.files, target.files)) {
        setFormatStatus("Project changed while formatting. Run Format Project again to refresh the preview.");
        return;
      }
      setReviewIndex(0);
      setPendingReview({ projectId: target.id, source: "formatting", title: "Review formatting preview", changes: result.changes });
      window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
      setFormatStatus(`${result.changes.length} file(s) ready to review${result.errors.length ? ` · skipped ${result.errors.length}` : ""}.`);
    } catch (error) {
      setFormatStatus(error instanceof Error ? `Formatting preview failed: ${error.message}` : "Formatting preview failed.");
    }
  };
  const fixAllAutoFixableProblems = async () => {
    setFormatStatus("Finding deterministic fixes…");
    try {
      const target = projectsRef.current.find(project => project.id === activeProject.id);
      if (!target) { setFormatStatus("Project is no longer available."); return; }
      const { fixJavaScriptProjectFiles, fixPythonProjectFiles, fixStyleProjectFiles } = await import("./codeStudioFormatting");
      const [javascript, python, styles] = await Promise.all([
        fixJavaScriptProjectFiles(target.files),
        fixPythonProjectFiles(target.files),
        fixStyleProjectFiles(target.files),
      ]);
      const fixes = new Map([...javascript, ...python, ...styles].map(file => [file.name, file.content]));
      for (const file of target.files.filter(item => /\.(?:[cm]?[jt]sx?)$/i.test(item.name) && !item.content.startsWith("data:"))) {
        const result = await queryLanguage(file.name, 0, "organizeImports");
        const edits = (result.fixes ?? []).flatMap(fix => fix.changes).filter(edit => edit.fileName === file.name).sort((left, right) => right.start - left.start);
        if (!edits.length) continue;
        let content = file.content;
        for (const edit of edits) content = content.slice(0, edit.start) + edit.text + content.slice(edit.start + edit.length);
        if (content !== file.content) fixes.set(file.name, content);
      }
      const latest = projectsRef.current.find(project => project.id === target.id);
      if (!latest || !sameProjectFileSnapshot(latest.files, target.files)) {
        setFormatStatus("Project changed while fixes were being prepared. Run Fix All again.");
        return;
      }
      if (!fixes.size) { setFormatStatus("No auto-fixable problems found."); return; }
      updateProject(project => ({ ...project, files: project.files.map(file => fixes.has(file.name) ? { ...file, content: fixes.get(file.name)! } : file) }));
      setFormatStatus(`Applied deterministic fixes to ${fixes.size} file(s).`);
    } catch (error) {
      setFormatStatus(error instanceof Error ? `Fix All failed: ${error.message}` : "Fix All failed.");
    }
  };
  const previewSharedProject = async () => {
    if (!pendingShared) return;
    try {
      const compiledProject = await compileSandboxProject(pendingShared);
      const preview = buildSandboxedSrcDoc(compiledProject, crypto.randomUUID());
      setReadOnlySharePreview({ ...preview, name: pendingShared.name });
    } catch (error) {
      setLogs((previous) => [...previous.slice(-49), { level: "error", text: error instanceof Error ? error.message : "Could not compile this shared project.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
    }
  };
  const undoLastDelete = () => {
    if (!undoProject) return;
    const project = projectsRef.current.find(p => p.id === undoProject.before.id);
    if (!project) return;
    try {
      const restored = undoStudioFileOperation(project, undoProject);
      setProjects(current => current.map(p => p.id === restored.id ? restored : p));
      setActiveProjectId(restored.id);
      setActiveFileId(restored.files[0]?.id ?? "");
      setUndoProject(null);
    } catch (error) {
      void studioAlert(error instanceof Error ? error.message : "Unable to undo file change.");
    }
  };
  const resolveTabConflict = (useIncoming: boolean) => {
    if (!tabConflict) return;
    const chosen = useIncoming ? tabConflict.incoming : tabConflict.current;
    const id = tabConflict.current.id;
    const merged = chosen
      ? projectsRef.current.some((project) => project.id === id) ? projectsRef.current.map((project) => project.id === id ? chosen : project) : [...projectsRef.current, chosen]
      : projectsRef.current.filter((project) => project.id !== id);
    // The stored version remains the baseline until the chosen local version is persisted.
    knownProjectsRef.current.set(id, tabConflict.incoming ? structuredClone(tabConflict.incoming) : null);
    conflictRef.current = false;
    projectsRef.current = merged;
    flushConflictChoiceRef.current = !useIncoming;
    setProjects(merged);
    if (chosen) setActiveProjectId(chosen.id);
    else if (!merged.some((project) => project.id === activeProjectId) && merged[0]) setActiveProjectId(merged[0].id);
    setTabConflict(null);
  };
  const saveSnapshot = async (name?: string, description?: string) => {
    if (savingSnapshot) return;
    setSavingSnapshot(true);
    try {
      const full = await loadProjectBodies(activeProject.id);
      await saveProjectSnapshot(full, true, { label: name, description, kind: "manual", always: Boolean(name?.trim() || description?.trim()) });
      setSnapshots(await loadProjectSnapshots(activeProject.id));
      setSnapshotName(""); setSnapshotDescription("");
    } finally {
      setSavingSnapshot(false);
    }
  };
  const editSnapshotDetails = async (snapshot: SandboxSnapshot, label: string, description: string) => {
    await updateProjectSnapshotDetails(activeProject.id, snapshot.id, { label, description });
    setSnapshots(await loadProjectSnapshots(activeProject.id));
  };
  const previewSnapshot = (snapshot: SandboxSnapshot) => {
    setPreviewingSnapshotId(snapshot.id);
    setRunProject(structuredClone(snapshot.project));
    setPreviewStopped(false);
    setRunKey(key => key + 1);
  };
  const returnToCurrentPreview = () => {
    setPreviewingSnapshotId(null);
    void triggerRun();
  };
  const forkSnapshot = async (snapshot: SandboxSnapshot) => {
    try {
      const revisionId = snapshot.contentHash ?? await studioProjectRevisionId(snapshot.project);
      const fork = forkSandboxProject(snapshot.project, { projectId: activeProject.id, revisionId, projectName: snapshot.projectName });
      setProjects(current => [...current, fork]);
      setActiveProjectId(fork.id);
      setActiveFileId(fork.files[0]?.id ?? "");
      setPreviewingSnapshotId(null);
      setRunProject(fork);
      setPreviewStopped(false);
      setRunKey(key => key + 1);
    } catch { setSaveState("error"); }
  };
  const restoreSnapshot = async (snapshot: SandboxSnapshot) => {
    const full = await loadProjectBodies(activeProject.id);
    const currentFiles = new Map(full.files.map(file => [file.name, file.content]));
    const targetFiles = new Map(snapshot.project.files.map(file => [file.name, file.content]));
    const changes = [...new Set([...currentFiles.keys(), ...targetFiles.keys()])].filter(name => currentFiles.get(name) !== targetFiles.get(name));
    const settingsChanged = JSON.stringify({ ...activeProject, files: [] }) !== JSON.stringify({ ...snapshot.project, files: [] });
    const preview = [...changes.slice(0, 12), ...(changes.length > 12 ? [`...and ${changes.length - 12} more files`] : []), ...(settingsChanged ? ["Project settings and processor configuration"] : [])];
    if (!await studioConfirm(`Restore "${snapshot.label || snapshot.projectName}" from ${new Date(snapshot.createdAt).toLocaleString()}?\n\nChanges to restore:\n${preview.length ? preview.join("\n") : "No content changes"}\n\nA recovery snapshot of the current project will be saved first.`, "Restore revision")) return;
    void saveProjectSnapshot(full, true, { label: `Before restoring ${snapshot.label || snapshot.projectName}`, kind: "recovery", always: true }).then(async () => {
      setSnapshots(await loadProjectSnapshots(activeProject.id));
      const restored = { ...snapshot.project, id: activeProject.id };
      setProjects((current) => current.map((project) => project.id === activeProject.id ? restored : project));
      setActiveFileId(restored.files[0]?.id ?? "");
      setPreviewingSnapshotId(null);
      setRunProject(restored);
      setPreviewStopped(false);
      setRunKey((key) => key + 1);
      setShowHistory(false);
    }).catch(() => setSaveState("error"));
  };
  const addFileWithPath = (rawPath: string) => {
    const trimmed = rawPath.trim();
    if (!trimmed || trimmed.endsWith("/")) return;
    const name = projectPath(trimmed.split("/").at(-1)?.includes(".") ? trimmed : `${trimmed}.js`).slice(1);
    if (activeProject.files.some(file => file.name === name)) throw new Error("File already exists.");
    const parent = name.split("/").slice(0, -1).join("/");
    const prepared = parent ? createProjectDirectory(activeProject, parent, true) : activeProject;
    const next = writeProjectText(prepared, name, "");
    updateProject(() => next);
    setCollapsedFolders({});
    setCollapsedExplorerSections({});
    openFile(next.files.find(file => file.name === name)!.id);
  };
  const commitNewFile = () => {
    const trimmed = newFileName.trim();
    if (!trimmed || trimmed.endsWith("/")) { setCreatingFile(false); setNewFileName(""); return; }
    try {
      const name = projectPath(trimmed.split("/").at(-1)?.includes(".") ? trimmed : trimmed + ".js").slice(1);
      if (activeProject.files.some(file => file.name === name)) throw new Error("File already exists.");
      const parent = name.split("/").slice(0, -1).join("/");
      const prepared = parent ? createProjectDirectory(activeProject, parent, true) : activeProject;
      const next = writeProjectText(prepared, name, "");
      updateProject(() => next);
      if (parent) {
        const parts = parent.split("/");
        setCollapsedFolders(old => {
          const copy = { ...old };
          for (let i = 0; i < parts.length; i++) delete copy[parts.slice(0, i + 1).join("/")];
          return copy;
        });
      }
      openFile(next.files.find(file => file.name === name)!.id);
      setCreatingFile(false);
      setNewFileName("");
    } catch (error) { void studioAlert(error instanceof Error ? error.message : "Invalid file path."); }
  };

  const commitNewFolder = () => {
    if (!newFolderName.trim() || newFolderName.trim().endsWith("/")) { setCreatingFolder(false); setNewFolderName(""); return; }
    try {
      const folderPath = projectPath(newFolderName.trim()).slice(1);
      const next = createProjectDirectory(activeProject, folderPath, true);
      updateProject(() => next);
      const parts = folderPath.split("/");
      setCollapsedFolders(old => {
        const copy = { ...old };
        for (let i = 0; i < parts.length; i++) delete copy[parts.slice(0, i + 1).join("/")];
        return copy;
      });
      setCreatingFolder(false);
      setNewFolderName("");
    } catch (error) { void studioAlert(error instanceof Error ? error.message : "Invalid folder path."); }
  };

  const removeFile = async (id: string) => {
    if (files.length <= 1) return;
    const target = files.find((f) => f.id === id);
    if (target && !await studioConfirm(`Delete "${target.name}"?`, "Delete file")) return;
    const next = files.filter((f) => f.id !== id);
    rememberFileOperation(activeProject);
    updateProject((proj) => removeProjectPath(proj, target!.name));
    if (activeFileId === id) setActiveFileId(next[0].id);
  };

  const removeFolder = async (folder: string) => {
    if (!await studioConfirm(`Delete folder "${folder}" and all its contents?`, "Delete folder")) return;
    const removedFiles = files.filter((file) => file.name.startsWith(`${folder}/`));
    const remaining = files.filter((file) => !file.name.startsWith(`${folder}/`));
    const nextFiles = remaining.length ? remaining : [{ id: crypto.randomUUID(), name: "index.html", lang: "html" as const, content: "" }];
    rememberFileOperation(activeProject);
    updateProject((project) => remaining.length ? removeProjectPath(project, folder, true) : ({
      ...project, files: nextFiles, folders: [], entryFile: undefined, previewDocument: undefined,
    }));
    const removedIds = new Set(removedFiles.map((file) => file.id));
    if (removedIds.has(activeFileId)) {
      setActiveFileId(nextFiles.find((file) => file.lang === "html")?.id ?? nextFiles[0].id);
    }
  };

  const duplicateFolder = (folder: string) => {
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) + "/" : "";
    const leaf = folder.split("/").at(-1) ?? folder;
    const existing = new Set([...files.map(file => file.name), ...(activeProject.folders ?? [])]);
    let destination = parent + leaf + " copy", suffix = 2;
    while (existing.has(destination)) destination = parent + leaf + " copy " + suffix++;
    transferInExplorer(folder, destination, "copy");
  };

  const transferInExplorer = (source: string, destination: string, mode: "copy" | "move") => {
    try {
      // Validate synchronously for clear feedback, then derive the actual transfer
      // from the latest project in updateProject. The rendered project can lag a
      // just-typed editor update when a file is renamed immediately afterwards.
      const validated = transferProjectPath(activeProject, source, destination, mode);
      if (validated === activeProject) return;
      rememberFileOperation(activeProject);
      updateProject(project => transferProjectPath(project, source, destination, mode));
    } catch (error) {
      void studioAlert(error instanceof Error ? error.message : "Could not move project path.");
    }
  };
  const togglePathSelection = (path: string) => setSelectedPaths(previous =>
    previous.includes(path) ? previous.filter(item => item !== path) : [...previous, path]);
  const applySelection = async (operation: "copy" | "move" | "delete") => {
    if (!selectedPaths.length) return;
    const destination = operation === "delete" ? "/" : await studioPrompt("Destination directory (project-relative)", "/");
    if (destination === null || (operation === "delete" && !await studioConfirm("Delete the selected paths and their contents?", "Delete paths"))) return;
    try {
      const next = editProjectSelection(activeProject, selectedPaths, operation, destination);
      rememberFileOperation(activeProject);
      updateProject(() => next);
      if (!next.files.some(file => file.id === activeFileId)) setActiveFileId(next.files[0].id);
      setSelectedPaths([]); setSelectionMode(false);
    } catch (error) { void studioAlert(error instanceof Error ? error.message : "Selection could not be changed."); }
  };

  const dropPaths = (paths: string[], folder: string) => {
    if (!paths.length) return;
    try {
      const next = editProjectSelection(activeProject, paths, "move", "/" + folder);
      if (next === activeProject) { setSelectedPaths([]); return; }
      rememberFileOperation(activeProject);
      updateProject(() => next);
      setSelectedPaths([]);
    } catch (error) { void studioAlert(error instanceof Error ? error.message : "Move failed."); }
  };

  const commitNewPkg = () => {
    const pkg = newPkgName.trim();
    if (pkg && !activeProject.packages.includes(pkg)) {
      updateProject((proj) => ({ ...proj, packages: [...proj.packages, pkg] }));
    }
    setAddingPkg(false);
    setNewPkgName("");
  };

  const errorCount = logs.filter((l) => l.level === "error").length;
  const saveLabel = !projectsLoaded ? "Loading local storage…" : storageUnavailable ? "Storage unavailable" : tabConflict ? "Conflict detected" : saveState === "error" ? "Save failed"
    : saveState === "saving" ? "Saving…" : "Saved locally";
  const comparisonSnapshot = snapshots.find((snapshot) => snapshot.id === compareSnapshotId);
  const snapshotDiff = comparisonSnapshot ? (() => {
    const before = new Map(comparisonSnapshot.project.files.map((file) => [file.name, file.content]));
    const now = new Map(activeProject.files.map((file) => [file.name, file.content]));
    return [
      ...[...now].flatMap(([name, content]) => !before.has(name) ? [{ name, kind: "Added" }] : before.get(name) !== content ? [{ name, kind: "Changed" }] : []),
      ...[...before.keys()].filter((name) => !now.has(name)).map((name) => ({ name, kind: "Removed" })),
      ...(JSON.stringify({ ...comparisonSnapshot.project, files: [] }) !== JSON.stringify({ ...activeProject, files: [] }) ? [{ name: "Project settings and processor configuration", kind: "Changed" }] : []),
    ];
  })() : [];
  const filters = useStudioSearchFilters();
  const searchOptions = React.useMemo(() => ({ query: searchQuery, caseSensitive: searchCaseSensitive, regex: searchRegex, wholeWord: filters.wholeWord, filename: filters.filename, include: filters.include, exclude: filters.exclude }), [searchQuery, searchCaseSensitive, searchRegex, filters.wholeWord, filters.filename, filters.include, filters.exclude]);
  const { searchResults, searchError, searchLoading } = useProjectSearch(activeProject, knownProjectsRef, searchOptions);

  const openSearchResult = (result: (typeof searchResults)[number]) => {
    openFile(result.file.id);
    setSearchSelection({ fileId: result.file.id, from: result.from, to: result.to, id: Date.now() });
  };

  const openConsoleLocation = (entry: ConsoleEntry) => {
    if (!entry.fileName || !entry.line) return;
    const file = files.find((candidate) => candidate.name === entry.fileName);
    if (!file) return;
    const lines = file.content.split("\n");
    const lineStart = lines.slice(0, Math.max(0, entry.line - 1)).reduce((offset, line) => offset + line.length + 1, 0);
    const lineLength = lines[entry.line - 1]?.length ?? 0;
    const from = lineStart + (entry.column ? Math.min(lineLength, Math.max(0, entry.column - 1)) : 0);
    openFile(file.id);
    setSearchSelection({ fileId: file.id, from, to: entry.column ? from : lineStart + lineLength, id: Date.now() });
  };
  const openSyntaxLocation = (diagnostic: (typeof syntaxDiagnostics)[number]) => {
    const file = files.find((candidate) => candidate.id === diagnostic.fileId);
    if (!file) return;
    const lines = file.content.split("\n");
    const from = lines.slice(0, Math.max(0, diagnostic.line - 1)).reduce((offset, line) => offset + line.length + 1, 0);
    openFile(file.id);
    setSearchSelection({ fileId: file.id, from, to: from + (lines[diagnostic.line - 1]?.length ?? 0), id: Date.now() });
  };
  const languageProject = async () => {
    if (!activeProject.files.some(file => file.unloaded)) return activeProject;
    const baseline = knownProjectsRef.current.get(activeProject.id);
    const revision = baseline && projectRevision(baseline);
    if (revision == null) throw new Error("Project revision is unavailable.");
    return loadLanguageProject(activeProject, revision);
  };
  const queryLanguage = async (fileName: string, position: number, kind: StudioLanguageQuery, completionIndex?: number) =>
    queryCodeStudioLanguage(studioLanguageFiles(await languageProject()), fileName, position, kind, browserPathForRoute("/code-studio/typescript-libs.json"), completionIndex);
  const languageAction = async (fileName: string, position: number, kind: "references" | "rename" | "symbols" | "implementation" | "incomingCalls" | "outgoingCalls") => {
    const origin = files.find(file => file.name === fileName);
    try {
      const result = await queryLanguage(fileName, position, kind);
      if (agentRuntimeRef.current.activeProjectId !== activeProject.id) return;
      if (origin) symbolOrigin.current = { fileId: origin.id, from: position, to: position };
      const locations = result.locations ?? [];
      if (kind !== "rename") { setLanguageLocations(locations); return; }
      if (!locations.length) return;
      const name = await studioPrompt("New symbol name");
      if (!name || !/^[A-Za-z_$][\w$]*$/.test(name)) return;
      const changes = activeProject.files.flatMap(file => {
        const edits = locations.filter(item => item.fileId === file.id).sort((a,b) => b.start - a.start);
        if (!edits.length) return [];
        let after = file.content;
        for (const edit of edits) after = after.slice(0, edit.start) + (edit.prefix ?? "") + name + (edit.suffix ?? "") + after.slice(edit.start + edit.length);
        return [{ path: file.name, before: file.content, after }];
      });
      setReviewIndex(0); setPendingReview({ projectId: activeProject.id, source: "typescript", title: "Review TypeScript rename", changes });
      window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
    } catch (error) { setLanguageServiceError(error instanceof Error ? error.message : "Language query failed."); }
  };
  const openTypeScriptSymbol = (fileName: string, offset: number) => {
    void languageProject().then(project => findCodeStudioDefinition(studioLanguageFiles(project), fileName, offset, browserPathForRoute("/code-studio/typescript-libs.json")))
      .then(async (definition) => {
        if (!definition || agentRuntimeRef.current.activeProjectId !== activeProject.id) return;
        const loaded = await loadProjectBodies(activeProject.id, definition.fileId);
        const target = loaded.files.find((file) => file.id === definition.fileId);
        if (!target) return;
        const from = target.content.split("\n").slice(0, definition.line - 1).reduce((sum, line) => sum + line.length + 1, 0) + definition.column - 1;
        const origin = files.find(file => file.name === fileName);
        jumpToSymbol({ fileId: target.id, from, to: Math.min(target.content.length, from + 1) },
          origin ? { fileId: origin.id, from: offset, to: offset } : undefined);
      })
      .catch((error: unknown) => setLanguageServiceError(error instanceof Error ? error.message : "Symbol navigation could not start."));
  };

  const applySearchReview = async (base: SandboxProject, next: SandboxProject) => {
    await saveProjectSnapshot(base);
    const current = projectsRef.current.find(project => project.id === base.id);
    if (agentRuntimeRef.current.activeProjectId !== base.id || !current || JSON.stringify(current.files) !== JSON.stringify(base.files)) throw new Error("Project changed. Search again.");
    updateProject(project => project.id === base.id && JSON.stringify(project.files) === JSON.stringify(base.files) ? { ...project, files: next.files } : project);
  };

  const organizeActiveImports = () => {
    void queryLanguage(activeFile.name, 0, "organizeImports").then(result => {
      const edits = result.fixes?.[0]?.changes ?? [];
      if (!edits.length) { setFormatStatus("Imports are already organized."); return; }
      updateProject(project => ({ ...project, files: project.files.map(file => {
        if (file.name !== activeFile.name || file.content !== activeFile.content) return file;
        let content = file.content;
        for (const edit of edits.filter(item => item.fileName === file.name).sort((a, b) => b.start - a.start)) {
          content = content.slice(0, edit.start) + edit.text + content.slice(edit.start + edit.length);
        }
        return { ...file, content };
      }) }));
      setFormatStatus("Organized imports.");
    }).catch((error: unknown) => setFormatStatus(error instanceof Error ? error.message : "Organize imports failed."));
  };

  const quickQuery = parseWorkbenchQuery(quickOpenQuery, quickOpenMode);
  const [quickSymbols, setQuickSymbols] = useState<NonNullable<StudioLanguageResult["locations"]>>([]);
  const [symbolLoading, setSymbolLoading] = useState(false);
  const symbolScope = quickQuery.kind === "document" || quickQuery.kind === "workspace" ? quickQuery.kind : null;
  useEffect(() => {
    if (!quickOpen || !symbolScope) return;
    setQuickSymbols([]); setSymbolLoading(false);
    let cancelled = false;
    setSymbolLoading(true);
    const timer = window.setTimeout(() => {
      void queryCodeStudioLanguage(studioLanguageFiles(activeProject), activeFile.name, 0, symbolScope === "document" ? "documentSymbols" : "symbols", browserPathForRoute("/code-studio/typescript-libs.json"), undefined, quickQuery.query)
        .then(result => { if (!cancelled) setQuickSymbols(result.locations ?? []); })
        .catch(() => { if (!cancelled) setQuickSymbols([]); })
        .finally(() => { if (!cancelled) setSymbolLoading(false); });
    }, 150);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [quickOpen, symbolScope, quickQuery.query, activeProject, activeFile.name]);
  const exportSourceArchive = (folder?: string) => downloadLoadedProjectArchive(activeProject, knownProjectsRef.current.get(activeProject.id), folder);
  const commands = createWorkbenchCommands({
    "focus-editor": () => window.dispatchEvent(new Event("runium-toggle-editor-focus")),
    back: () => { const id = navigationHistory.move(-1); if (id) openFile(id); }, forward: () => { const id = navigationHistory.move(1); if (id) openFile(id); },
    ...locationCommands,
    ...Object.fromEntries(["split-right", "split-down", "close-tab", "reopen-tab", "pin-tab"].map(command => [command, () => window.dispatchEvent(new CustomEvent("runium-editor-group-command", { detail: { instanceId: activeEditorInstanceRef.current, command } }))])),
    symbols: () => { void languageAction(activeFile.name, 0, "symbols"); }, "organize-imports": organizeActiveImports,
    snippets: () => { const existing = files.find(file => file.name === STUDIO_SNIPPET_FILE);
      if (existing) { openFile(existing.id); return; }
      const next = writeProjectText(activeProject, STUDIO_SNIPPET_FILE, STUDIO_SNIPPET_STARTER);
      updateProject(() => next); openFile(next.files.find(file => file.name === STUDIO_SNIPPET_FILE)!.id); },
    workflows: () => setShowWorkflows("workflows"), architecture: () => setPowerDialog("architecture"), "file-history": () => setPowerDialog("history"), run: triggerRun, format: () => requestFormat(),
    "development-tasks": () => { setShowWorkflows("tasks"); },
    "format-selection": () => requestFormat(true), "format-project": () => { void formatProjectWithPreview(); },
    "fix-all": () => { void fixAllAutoFixableProblems(); }, stop: () => setPreviewStopped(true),
    autorun: () => setAutoRun(enabled => !enabled),
    ...Object.fromEntries(["explorer", "search", "settings", "git", "terminal", "problems", "tests", "build-output", "debug-console", "history", "dependencies", "step-debugger"].map(type => [type, () => openWorkbenchPanel(type)])),
    "new-file": () => { openWorkbenchPanel("explorer"); setCreatingFile(true); setNewFileName(""); },
    "new-folder": () => { openWorkbenchPanel("explorer"); setCreatingFolder(true); setNewFolderName(""); },
    snapshot: () => { void saveSnapshot().catch(() => setSaveState("error")); },
    download: () => { void exportSourceArchive(); },
  }, { back: navigationHistory.canBack ? "" : "No previous file", forward: navigationHistory.canForward ? "" : "No next file", ...locationUnavailable });
  const runWorkbenchCommand = (command: (typeof commands)[number]) => {
    if (command.unavailable) return;
    recordWorkbenchRecent(activeProject.id, "commands", command.id); command.run();
  };
  const lineNumber = quickQuery.kind === "line" ? Number(quickQuery.query) : 0;
  const lineItem = { id: "line", label: `Go to line ${lineNumber}`, detail: activeFile.name, run: () => {
    const lines = activeFile.content.split("\n"), line = Math.max(1, Math.min(lines.length, lineNumber));
    const from = lines.slice(0, line - 1).reduce((offset, text) => offset + text.length + 1, 0);
    setSearchSelection({ fileId: activeFile.id, from, to: from, id: Date.now() });
  } };
  const quickOpenItems = !quickOpen ? [] : quickQuery.kind === "commands"
    ? rankWorkbenchItems(commands, quickQuery.query, c => `${c.category}: ${c.label} ${c.keywords ?? ""}`, readWorkbenchRecent(activeProject.id, "commands"), c => c.id)
      .map(c => ({ id: c.id, label: `${c.category}: ${c.label}`, detail: c.unavailable || c.shortcut || c.category, disabled: Boolean(c.unavailable), run: () => runWorkbenchCommand(c) }))
    : quickQuery.kind === "line" ? (Number.isInteger(lineNumber) && lineNumber > 0 ? [lineItem] : [])
    : symbolScope ? rankWorkbenchItems(quickSymbols.filter(s => symbolScope === "workspace" || s.fileId === activeFile.id), quickQuery.query, s => s.name ?? "")
      .slice(0, 30).map(s => ({ id: s.fileId + ":" + s.start, label: s.name ?? "Symbol", detail: s.fileName, run: () => {
        jumpToSymbol({ fileId: s.fileId, from: s.start, to: s.start + s.length }, currentLocation());
      } }))
    : rankWorkbenchFiles(files, quickQuery.query, readWorkbenchRecent(activeProject.id, "files")).map(file => ({ id: file.id, label: file.name, detail: "File", run: () => openFile(file.id) }));

  const importFiles = async (incoming: SandboxProject["files"], folders: string[], defaultChoice: ImportChoice) => {
    const assessment = assessStudioImport(incoming);
    if (assessment.status !== "browser-compatible" && incoming.some(file => /^(?:package\.json|(?:webpack|vite|rollup|next|nuxt|angular)\.config\.)/i.test(file.name))) {
      const decision = await studioChoose(assessment.message, [
        { value: "import", label: "Import source files", description: "Preserve the original files and configuration." },
        { value: "cancel", label: "Cancel import", description: "Leave the project unchanged." },
      ], undefined, "Review import compatibility");
      if (decision?.value !== "import") return;
    }
    const existingNames = new Set(files.map(file => file.name));
    const conflicts = incoming.filter(file => existingNames.has(file.name));
    const choices = new Map<string, ImportChoice>();
    for (let index = 0; index < conflicts.length; index++) {
      const file = conflicts[index];
      if (!file) continue;
      const result = await studioChoose(
        `${file.name} already exists. Choose how to import this file. ${conflicts.length - index} conflict${conflicts.length - index === 1 ? "" : "s"} remaining.`,
        [
          { value: "replace", label: `Replace ${file.name}`, description: "Overwrite the existing file contents with the imported version.", destructive: true },
          { value: "skip", label: "Keep existing file", description: "Do not import this conflicting file." },
          { value: "keep-both", label: `Keep both ${file.name} files`, description: "Rename the imported copy so neither file is lost." },
        ],
        "Apply this choice to all remaining conflicts",
      );
      if (!result || !["replace", "skip", "keep-both"].includes(result.value)) return;
      choices.set(file.name, result.value as ImportChoice);
      if (result.applyToRemaining) {
        for (const remaining of conflicts.slice(index + 1)) choices.set(remaining.name, result.value as ImportChoice);
        break;
      }
    }
    const merged = mergeStudioImports(activeProject, incoming, folders, conflicts.length ? choices : defaultChoice);
    rememberFileOperation(activeProject);
    updateProject(project => mergeStudioImports(project, incoming, folders, conflicts.length ? choices : defaultChoice).project);
    if (merged.firstId) setActiveFileId(merged.firstId);
  };
  const uploadFiles = async (uploaded: FileList | null) => {
    if (!uploaded?.length) return;
    const controller = new AbortController(); setImportController(controller);
    try { const incoming = await readStudioUploads(uploaded, controller.signal); setImportController(null); await importFiles(incoming, [], "replace"); }
    catch (error) { if (!controller.signal.aborted) void studioAlert(error instanceof Error ? error.message : "Import failed."); }
    finally { setImportController(null); }
  };
  const connectLocalFolder = async () => {
    try {
      const handle = await pickStudioDirectory();
      const contents = await readStudioDirectory(handle);
      const starter = makeProject(handle.name, "blank");
      const project = { ...starter, files: contents.files.length ? contents.files : [{ id: crypto.randomUUID(), name: "index.html", lang: "html" as const, content: "" }], folders: contents.folders };
      localDirectorySessionsRef.current.set(project.id, { handle, baseline: studioDirectorySnapshot(contents) });
      try { localStorage.setItem(`runium:view:${project.id}`, playgroundMode ? "simple" : "advanced"); } catch { /* optional per-project view preference */ }
      setProjects(current => [...current, project]);
      setActiveProjectId(project.id);
      setActiveFileId(project.files[0]?.id ?? "");
      setRunProject(project);
      setPreviewingSnapshotId(null);
      setPreviewStopped(false);
      setRunKey(key => key + 1);
      setLocalDirectoryNotice(`Opened “${handle.name}” locally. File access stays connected in this tab until you disconnect.`);
      setShowAddMenu(false);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setLocalDirectoryNotice(error instanceof Error ? error.message : "Could not open this folder.");
    }
  };

  const syncLocalFolder = async (overwriteConflicts = false) => {
    const session = localDirectorySessionsRef.current.get(activeProject.id);
    if (!session) return;
    try {
      const diskContents = await readStudioDirectory(session.handle);
      const disk = studioDirectorySnapshot(diskContents);
      const local = studioDirectorySnapshot(activeProject);
      const changes = compareStudioDirectoryChanges(session.baseline, local, disk);
      if (changes.conflicts.length && !overwriteConflicts) {
        setLocalDirectoryConflicts(changes.conflicts);
        setLocalDirectoryNotice(`${changes.conflicts.length} file(s) changed both in Runium and in the connected folder. Choose whether to overwrite those disk files or reload the folder.`);
        return;
      }
      if (changes.conflicts.length && !await studioConfirm(`Overwrite these externally changed files with the Runium versions?\n\n${changes.conflicts.slice(0, 20).join("\n")}${changes.conflicts.length > 20 ? "\n…and more" : ""}`, "Overwrite files")) return;
      for (const path of changes.writePaths) {
        const content = local.get(path);
        if (content !== undefined) await writeStudioDirectoryFile(session.handle, path, content);
      }
      const written = new Set(changes.writePaths);
      for (const path of changes.conflicts) {
        if (written.has(path)) continue;
        const content = local.get(path);
        if (content !== undefined) await writeStudioDirectoryFile(session.handle, path, content);
      }
      for (const [path, content] of local) {
        if (written.has(path) || changes.conflicts.includes(path)) session.baseline.set(path, content);
      }
      setLocalDirectoryConflicts([]);
      const details = [
        `Saved ${changes.writePaths.length + changes.conflicts.length} changed file(s) to “${session.handle.name}”.`,
        changes.externalOnly.length ? `${changes.externalOnly.length} external change(s) remain; use Reload from folder to import them.` : "",
        changes.removedInRunium.length ? `${changes.removedInRunium.length} file(s) removed in Runium remain on disk until you remove them there.` : "",
      ].filter(Boolean).join(" ");
      setLocalDirectoryNotice(details);
    } catch (error) { setLocalDirectoryNotice(error instanceof Error ? error.message : "Could not save changes to the connected folder."); }
  };

  const reloadLocalFolder = async () => {
    const session = localDirectorySessionsRef.current.get(activeProject.id);
    if (!session) return;
    try {
      const contents = await readStudioDirectory(session.handle);
      const local = studioDirectorySnapshot(activeProject);
      const changes = compareStudioDirectoryChanges(session.baseline, local, studioDirectorySnapshot(contents));
      if ((changes.conflicts.length || changes.writePaths.length) && !await studioConfirm("Reload the connected folder and discard unsaved Runium file changes?", "Reload folder")) return;
      const priorIds = new Map(activeProject.files.map(file => [file.name, file.id]));
      const files = contents.files.length
        ? contents.files.map(file => ({ ...file, id: priorIds.get(file.name) ?? file.id }))
        : [{ id: priorIds.get("index.html") ?? crypto.randomUUID(), name: "index.html", lang: "html" as const, content: "" }];
      const reloaded = { ...activeProject, files, folders: contents.folders };
      session.baseline = studioDirectorySnapshot(contents);
      setProjects(current => current.map(project => project.id === reloaded.id ? reloaded : project));
      setActiveFileId(reloaded.files[0]?.id ?? "");
      setRunProject(reloaded);
      setPreviewStopped(false);
      setRunKey(key => key + 1);
      setLocalDirectoryConflicts([]);
      setLocalDirectoryNotice(`Reloaded “${session.handle.name}” from disk.`);
    } catch (error) { setLocalDirectoryNotice(error instanceof Error ? error.message : "Could not reload the connected folder."); }
  };

  const disconnectLocalFolder = () => {
    localDirectorySessionsRef.current.delete(activeProject.id);
    setLocalDirectoryConnection(null);
    setLocalDirectoryConflicts([]);
    setLocalDirectoryNotice("Folder access disconnected. The Runium project remains in IndexedDB.");
  };
  const importArchive = async (archive: File | undefined) => {
    if (!archive) return;
    const controller = new AbortController(); setImportController(controller);
    try { const result = await readStudioArchive(archive, controller.signal); setImportController(null); await importFiles(result.files, result.folders, "keep-both"); }
    catch (error) { if (!controller.signal.aborted) throw error; }
    finally { setImportController(null); }
  };
  const explorerFolders = [...projectDirectories(activeProject)].filter(path => path !== "/").map(path => path.slice(1)).filter(path => showHiddenExplorerFiles || !isHiddenExplorerPath(path)).sort();
  const revealExplorerFile = () => {
    const ancestors: Record<string, boolean> = {};
    const parts = activeFile.name.split("/").slice(0, -1);
    for (let i = 1; i <= parts.length; i++) ancestors[parts.slice(0, i).join("/")] = false;
    setCollapsedFolders(ancestors);
    setCollapsedExplorerSections({});
  };
  const folderChildren = (folder: string) => explorerFolders.filter((candidate) => {
    const parent = candidate.includes("/") ? candidate.slice(0, candidate.lastIndexOf("/")) : "";
    return parent === folder;
  });
  const directFolderFiles = (folder: string) => (explorerIndex.byParent.get(folder) ?? []).filter(file => showHiddenExplorerFiles || !isHiddenExplorerPath(file.name));
  const fileLeafParts = (file: SandboxProject["files"][number]) => {
    const leaf = file.name.split("/").at(-1) ?? file.name;
    const dot = leaf.lastIndexOf(".");
    return dot > 0 ? { stem: leaf.slice(0, dot), extension: leaf.slice(dot) } : { stem: leaf, extension: "" };
  };
  const beginRenameFile = (file: SandboxProject["files"][number]) => {
    setOpenFileActionsId(null);
    setRenamingFileExtensionId(null);
    setRenamingFileId(file.id);
    setRenamingFileStem(fileLeafParts(file).stem);
    setRenamingFileExtension(fileLeafParts(file).extension);
  };
  const focusFileRow = (id: string) => {
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-file-name-id="${CSS.escape(id)}"]`)?.focus());
  };
  const commitRenameFile = (file: SandboxProject["files"][number]) => {
    if (renamingFileId !== file.id) return;
    const stem = renamingFileStem.trim();
    const { extension } = fileLeafParts(file);
    const currentLeaf = file.name.split("/").at(-1) ?? file.name;
    const nextLeaf = `${stem}${extension}`;
    setRenamingFileId(null);
    setRenamingFileExtensionId(null);
    if (!stem || nextLeaf === currentLeaf || stem.includes("/") || stem === "." || stem === "..") return;
    const directory = file.name.includes("/") ? `${file.name.slice(0, file.name.lastIndexOf("/"))}/` : "";
    const path = `${directory}${nextLeaf}`;
    if (files.some((candidate) => candidate.id !== file.id && candidate.name === path)) {
      void studioAlert(`A file named "${path}" already exists.`);
      return;
    }
    transferInExplorer(file.name, path, "move");
  };
  const beginRenameFileExtension = (file: SandboxProject["files"][number]) => {
    if (renamingFileId !== file.id) return;
    setRenamingFileExtension(fileLeafParts(file).extension);
    setRenamingFileExtensionId(file.id);
  };
  const commitRenameFileExtension = async (file: SandboxProject["files"][number]) => {
    if (renamingFileExtensionId !== file.id || renamingFileId !== file.id) return;
    setRenamingFileExtensionId(null);
    const { extension } = fileLeafParts(file);
    const nextExtension = renamingFileExtension.trim() ? (renamingFileExtension.trim().startsWith(".") ? renamingFileExtension.trim() : `.${renamingFileExtension.trim()}`) : "";
    if (nextExtension === extension) { commitRenameFile(file); return; }
    if (/[\\/\s]/.test(nextExtension) || nextExtension === ".") {
      await studioAlert("Enter a valid file extension without spaces or path separators.");
      commitRenameFile(file);
      return;
    }
    const directory = file.name.includes("/") ? `${file.name.slice(0, file.name.lastIndexOf("/"))}/` : "";
    const nextStem = renamingFileStem.trim();
    if (!nextStem || nextStem.includes("/") || nextStem === "." || nextStem === "..") {
      await studioAlert("Enter a valid file name.");
      commitRenameFile(file);
      return;
    }
    const path = `${directory}${nextStem}${nextExtension}`;
    if (files.some((candidate) => candidate.id !== file.id && candidate.name === path)) {
      await studioAlert(`A file named "${path}" already exists.`);
      commitRenameFile(file);
      return;
    }
    const oldType = extension || "no extension";
    const nextType = nextExtension || "no extension";
    const accepted = await studioConfirm(`Changing ${oldType} to ${nextType} can change syntax highlighting and how Runium treats this file. Continue?`, "Change file type");
    if (accepted) {
      setRenamingFileId(null);
      setRenamingFileExtensionId(null);
      transferInExplorer(file.name, path, "move");
    } else commitRenameFile(file);
  };
  const duplicateFile = (file: SandboxProject["files"][number]) => {
    const slash = file.name.lastIndexOf("/");
    const directory = slash >= 0 ? file.name.slice(0, slash + 1) : "";
    const leaf = slash >= 0 ? file.name.slice(slash + 1) : file.name;
    const dot = leaf.lastIndexOf(".");
    const stem = dot > 0 ? leaf.slice(0, dot) : leaf;
    const extension = dot > 0 ? leaf.slice(dot) : "";
    let suffix = 2;
    let name = `${directory}${stem} copy${extension}`;
    while (files.some((candidate) => candidate.name === name)) name = `${directory}${stem} copy ${suffix++}${extension}`;
    const copy = { ...file, id: crypto.randomUUID(), name };
    rememberFileOperation(activeProject);
    updateProject((project) => {
      const sourcePlugins = project.playground?.filePlugins?.[file.name];
      const playground = sourcePlugins && project.playground
        ? { ...project.playground, filePlugins: { ...project.playground.filePlugins, [name]: structuredClone(sourcePlugins) } }
        : project.playground;
      return { ...project, playground, files: [...project.files, copy] };
    });
    openFile(copy.id);
  };
  const toggleFileMenu = (trigger: HTMLButtonElement, id: string) => {
    const rect = trigger.getBoundingClientRect();
    const width = 160, height = id.startsWith("folder:") ? 205 : 140, gap = 4;
    setFileMenuPosition({
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      top: rect.bottom + gap + height <= window.innerHeight ? rect.bottom + gap : Math.max(8, rect.top - height - gap),
    });
    setOpenFileActionsId(current => current === id ? null : id);
  };
  const renderFileActions = (file: SandboxProject["files"][number], actions?: SimpleExplorerActions) => {
    const isOpen = openFileActionsId === file.id;
    return <div className="cp-file-overflow" ref={isOpen ? fileActionsRef : null}>
      <button type="button" className="cp-file-actions-trigger" aria-label={`File actions for ${file.name}`} aria-expanded={isOpen} aria-controls={`cp-file-actions-${file.id}`} title="File actions" onClick={(event) => toggleFileMenu(event.currentTarget, file.id)}>
        <MoreVertical size={14} />
      </button>
      {isOpen && createPortal(<div id={`cp-file-actions-${file.id}`} className="cp-file-overflow-panel" role="group" aria-label={`Actions for ${file.name}`} ref={fileMenuRef} style={fileMenuPosition} onKeyDown={navigateFileMenu}>
        {actions && <><button type="button" onClick={() => { setOpenFileActionsId(null); (actions.newPanel ?? actions.open)(file.id); }}>Open in new panel</button><button type="button" onClick={() => { setOpenFileActionsId(null); actions.replace(file.id); }}>Replace active panel</button></>}
        <button type="button" onClick={() => beginRenameFile(file)}><Pencil size={13} />Rename</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); duplicateFile(file); }}><Copy size={13} />Duplicate</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); void navigator.clipboard?.writeText(file.name); }}><Copy size={13} />Copy path</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); downloadFile(file); }}><Download size={13} />Download</button>
        <button type="button" disabled={files.length <= 1} title={files.length <= 1 ? "A project must keep at least one file." : `Delete ${file.name}`} onClick={() => { setOpenFileActionsId(null); removeFile(file.id); }}><Trash2 size={13} />Delete</button>
      </div>, document.body)}
    </div>;
  };
  const navigateFileMenu = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      fileActionsRef.current?.querySelector<HTMLButtonElement>(".cp-file-actions-trigger")?.focus();
      setOpenFileActionsId(null);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };
  const renderFileLabel = (file: SandboxProject["files"][number], actions?: SimpleExplorerActions) => {
    const { stem, extension } = fileLeafParts(file);
    const leaf = file.name.split("/").at(-1) ?? file.name;
    const hasDuplicateBasename = (explorerIndex.basenameCounts.get(leaf) ?? 0) > 1;
    const isRenaming = renamingFileId === file.id;
    const dirtyMark = isFileDirty(file) ? " •" : "";
    return <div className={`cp-file-label${isRenaming ? " is-renaming" : ""}`} onClick={(event) => {
      // The icon and row padding should open the file too. Rename and extension controls stay independent.
      if (!isRenaming && !(event.target as Element).closest("button, input")) (actions?.open ?? openFile)(file.id);
    }}>
      <FileIcon name={file.name} />
      {isRenaming
        ? <input ref={renamingFileStemInput} className="cp-file-name-input" aria-label={`Rename ${file.name} before its extension`} autoFocus onFocus={(event) => event.currentTarget.select()} value={renamingFileStem} onChange={(event) => setRenamingFileStem(event.target.value)} onBlur={(event) => {
          if ((event.relatedTarget as HTMLElement | null)?.closest(".cp-file-extension-edit-trigger, .cp-file-extension-input")) return;
          commitRenameFile(file);
        }} onKeyDown={(event) => {
          if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); focusFileRow(file.id); }
          if (event.key === "Escape") { event.preventDefault(); setRenamingFileExtensionId(null); setRenamingFileId(null); setRenamingFileStem(""); focusFileRow(file.id); }
        }} />
        : <button type="button" data-file-name-id={file.id} className="cp-file-name-open" aria-label={hasDuplicateBasename ? file.name : leaf} onClick={() => (actions?.open ?? openFile)(file.id)} title="Open file">{stem}</button>}
      {isRenaming
        ? renamingFileExtensionId === file.id
          ? <input className="cp-file-extension-input" aria-label={`Rename extension for ${file.name}`} autoFocus onFocus={(event) => event.currentTarget.select()} value={renamingFileExtension} placeholder=".ext" onChange={(event) => setRenamingFileExtension(event.target.value)} onBlur={() => { void commitRenameFileExtension(file); }} onKeyDown={(event) => {
              if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
              if (event.key === "Escape") { event.preventDefault(); setRenamingFileExtension(fileLeafParts(file).extension); setRenamingFileExtensionId(null); requestAnimationFrame(() => renamingFileStemInput.current?.focus()); }
            }} />
          : <button type="button" className="cp-file-extension-edit-trigger" aria-label={`Edit extension for ${file.name}`} title="Click to edit the extension" onClick={() => beginRenameFileExtension(file)}>{extension || "+ ext"}</button>
        : <span className={`cp-file-extension${extension ? "" : " no-extension"}`} aria-hidden="true">{extension}</span>}
      {dirtyMark && <span className="cp-file-dirty-mark" aria-hidden="true" title="Unsaved changes">•</span>}
    </div>;
  };
  const renderFolderActions = (folder: string) => {
    const key = `folder:${folder}`;
    const isOpen = openFileActionsId === key;
    const safeId = folder.replace(/[^a-z0-9_-]/gi, "-");
    return <div className="cp-file-overflow" ref={isOpen ? fileActionsRef : null}>
      <button type="button" className="cp-file-actions-trigger" aria-label={`Folder actions for ${folder}`} aria-expanded={isOpen} aria-controls={`cp-folder-actions-${safeId}`} title="Folder actions" onClick={(event) => toggleFileMenu(event.currentTarget, key)}><MoreVertical size={14} /></button>
      {isOpen && createPortal(<div id={`cp-folder-actions-${safeId}`} className="cp-file-overflow-panel" role="group" aria-label={`Actions for ${folder}`} ref={fileMenuRef} style={fileMenuPosition} onKeyDown={navigateFileMenu}>
        <button type="button" onClick={() => { setOpenFileActionsId(null); setNewFileName(folder + "/"); setCreatingFile(true); }}><FilePlus size={13} />New file here</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); setNewFolderName(folder + "/"); setCreatingFolder(true); }}><FolderPlus size={13} />New folder here</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); renameFolder(folder); }}><Pencil size={13} />Rename</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); duplicateFolder(folder); }}><Copy size={13} />Duplicate</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); void exportSourceArchive(folder); }}><Download size={13} />Download folder</button>
        <button type="button" onClick={() => { setOpenFileActionsId(null); removeFolder(folder); }}><Trash2 size={13} />Delete</button>
      </div>, document.body)}
    </div>;
  };
  const renameFolder = async (folder: string) => {
    const leaf = folder.split("/").at(-1) ?? folder;
    const nextLeaf = (await studioPrompt("Rename folder", leaf))?.trim();
    if (!nextLeaf || nextLeaf === leaf || nextLeaf === "." || nextLeaf === ".." || /[\\/\0]/.test(nextLeaf)) return;
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "";
    const nextPath = parent ? `${parent}/${nextLeaf}` : nextLeaf;
    const nextAbs = "/" + nextPath;
    if (projectDirectories(activeProject).has(nextAbs) || files.some((file) => projectPath(file.name) === nextAbs)) {
      await studioAlert(`A file or folder named "${nextPath}" already exists.`);
      return;
    }
    transferInExplorer(folder, nextPath, "move");
  };
  const renderFolder = (folder: string, actions?: SimpleExplorerActions): React.ReactNode => {
    const isCollapsed = Boolean(collapsedFolders[folder]);
    return <div key={folder} className="cp-folder-node" role="treeitem" aria-expanded={!isCollapsed}>
      <div className={`cp-folder-row${dragOverFolder === folder ? " is-drop-target" : ""}`}>
        {selectionMode && <input type="checkbox" aria-label={`Select folder ${folder}`} checked={selectedPaths.includes(folder)} onChange={() => togglePathSelection(folder)} />}
        <button type="button" draggable onDragStart={(event) => { startExplorerDrag(event, folder, selectedPaths); }} onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(folder); }} onDragLeave={() => setDragOverFolder(null)} onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragOverFolder(null); dropPaths(readExplorerDrop(event), folder); }} onDoubleClick={() => renameFolder(folder)} onClick={() => setCollapsedFolders((current) => ({ ...current, [folder]: !current[folder] }))} className="cp-file-btn cp-folder-button" aria-expanded={!isCollapsed} title="Drag to move, double-click to rename">
          <span className="cp-folder-chevron">{isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}</span><Folder aria-hidden="true" size={15} /><span>{folder.split("/").at(-1)}</span>
        </button>
        {renderFolderActions(folder)}
      </div>
      {!isCollapsed && <div role="group" className="cp-folder-children">
        {folderChildren(folder).map((child) => renderFolder(child, actions))}
        {<ExplorerFilePage files={directFolderFiles(folder)} activeId={activeFile.id} render={file => <div key={file.id} role="treeitem" aria-selected={activeFile.id === file.id} className="cp-file-row cp-file-row-nested">
          {selectionMode && <input type="checkbox" aria-label={`Select file ${file.name}`} checked={selectedPaths.includes(file.name)} onChange={() => togglePathSelection(file.name)} />}
          <div className={`cp-file-btn cp-file-entry${activeFile.id === file.id ? " is-active" : ""}`} draggable onDragStart={(event) => { startExplorerDrag(event, file.name, selectedPaths); }} title="Drag to move; use file actions to rename">{renderFileLabel(file, actions)}</div>
          {renderFileActions(file, actions)}
        </div>} />}
      </div>}
    </div>;
  };

  const renderEditor = (file: SandboxProject["files"][number], _editorInstanceId: string, isActive: boolean, focusRequest?: number) => file.unloaded
    ? <RuniumSpinner size="sm" label="Loading file…" /> : file.content.startsWith("data:") ? (() => {
    const mime = file.content.match(/^data:([^;,]+)/)?.[1] ?? mimeTypeForFile(file.name);
    return <div className="cp-asset-preview">
      {mime.startsWith("image/") ? <img src={file.content} alt={file.name} /> : mime.startsWith("audio/") ? <audio controls src={file.content} /> : mime.startsWith("video/") ? <video controls src={file.content} /> : mime === "application/pdf" ? <iframe title={`Preview ${file.name}`} src={file.content} /> : <div><FileIcon name={file.name} /><p>Preview is unavailable for this file type.</p></div>}
      <button type="button" className="cp-btn" onClick={() => downloadFile(file)}><Download size={13} />Download {file.name.split("/").at(-1)}</button>
    </div>;
  })() : <CodeStudioEditor
    fileId={`${activeProject.id}:file:${file.id}`}
    name={file.name}
    mobileInput={playgroundMode}
    syntaxName={(() => {
      if (!playgroundMode) return undefined;
      const config = playgroundConfig(activeProject);
      if (file.id === files.find(f => f.lang === "html")?.id && config.html !== "html") return config.html === "markdown" ? "index.md" : "index.pug";
      if (file.id === files.find(f => f.lang === "css")?.id && config.css !== "css") return `styles.${config.css === "stylus" ? "styl" : config.css}`;
      if (file.name === "script.js" && config.javascript !== "javascript" && config.javascript !== "coffee") return `script.${({ typescript: "ts", jsx: "jsx", tsx: "tsx" })[config.javascript]}`;
      return undefined;
    })()}
    value={file.content}
    fontSize={fontSize}
    wordWrap={wordWrap}
    indentSize={indentSize} indentStyle={indentStyle}
    editorTheme={editorTheme}
    focusRequest={focusRequest}
    selection={isActive && searchSelection?.fileId === file.id ? searchSelection : undefined}
    formatRequest={0}
    formatSelection={false}
    automaticFormatting={formatOnSave}
    formatOnPaste={formatOnPaste}
    formattingFiles={activeProject.files}
    typeDiagnostics={typeDiagnostics}
    onSelectionChange={isActive && !vibeMode && !visualMode ? selection => setAgentSourceSelection(selection ? { fileId: file.id, ...selection } : null) : undefined} onAskVibe={selection => { void askVibe(file.id, "selection", "Source selection", selection); }}
    onChange={(value, position) => { lastEdits.current.set(activeProjectId, { fileId: file.id, from: position, to: position }); setSaveState("saving");
      updateProject((project) => ({ ...project, files: project.files.map((item) => item.id === file.id ? { ...item, content: value } : item) })); }}
    onCursor={isActive ? (ln, col) => setCursor({ ln, col }) : () => undefined} onRun={triggerRun}
    onFormatRequest={isActive ? () => requestFormat(false, file.id) : () => undefined}
    onFormatStatus={isActive ? setFormatStatus : () => undefined}
    onDiagnostics={isActive ? (items) => setSyntaxDiagnostics(items.map((item) => ({ ...item, fileId: file.id, fileName: file.name }))) : () => undefined}
    onOpenFile={(path) => { const target = files.find((candidate) => candidate.name === path); if (!target) return false; openFile(target.id); return true; }}
    onOpenSymbol={(position) => openTypeScriptSymbol(file.name, position)}
    onLanguageQuery={(kind, position, index) => queryLanguage(file.name, position, kind, index)}
    onLanguageAction={(kind, position) => {
      if (kind === "typeDefinition") {
        void queryLanguage(file.name, position, kind).then(result => {
          const target = result.locations?.[0];
          const source = target && files.find(candidate => candidate.id === target.fileId);
          if (!target || !source) { setFormatStatus("No project type definition found."); return; }
          const from = target.start;
          jumpToSymbol({ fileId: source.id, from, to: Math.min(source.content.length, from + target.length) },
            { fileId: file.id, from: position, to: position });
        }).catch(error => setLanguageServiceError(error instanceof Error ? error.message : "Type navigation failed."));
        return;
      }
      if (kind !== "fixes" && kind !== "organizeImports") { void languageAction(file.name, position, kind); return; }
      void queryLanguage(file.name, position, kind).then(async result => {
        const fixes = result.fixes ?? [];
        if (kind === "organizeImports" && !fixes[0]?.changes.length) { setFormatStatus("Imports are already organized."); return; }
        if (!fixes.length) { setFormatStatus("No TypeScript fixes at the cursor."); return; }
        const choice = kind === "organizeImports" || fixes.length === 1 ? "1" : await studioPrompt("Choose a TypeScript fix:\n" + fixes.map((fix, i) => `${i + 1}. ${fix.description}`).join("\n"), "1");
        if (!choice || !/^\d+$/.test(choice)) return;
        const fix = fixes[Number(choice) - 1];
        if (!fix) return;
        const changes = prepareStudioLanguageReview(activeProject, fix);
        if (!changes.length) { setFormatStatus("No changes to review."); return; }
        setReviewIndex(0); setPendingReview({ projectId: activeProject.id, source: "typescript", title: kind === "organizeImports" ? "Review organized imports" : "Review TypeScript fixes", changes });
        window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: "diff-review" }));
        setFormatStatus("TypeScript changes ready for review.");
      }).catch((error: unknown) => setFormatStatus(error instanceof Error ? error.message : "TypeScript fix failed."));
    }}
  />;

  const applyReviewedChanges = async (indexes: number[]) => {
    if (!pendingReview) return;
    const target = projectsRef.current.find(project => project.id === pendingReview.projectId);
    if (!target) { void studioAlert("The project for this review no longer exists."); return; }
    const changes = indexes.map(index => pendingReview.changes[index]).filter((change): change is NonNullable<typeof change> => Boolean(change));
    if (!changes.length) return;
    const stale = changes.some(change => (target.files.find(file => file.name === change.path)?.content ?? "") !== change.before);
    if (stale) { void studioAlert("The project changed after this review was opened. Recreate the review from the current files."); return; }
    const formattedAfter = new Map<string, string>();
    const formattingSkipped: string[] = [];
    if (pendingReview.source === "agent") {
      const formatting = await import("./codeStudioFormatting");
      const proposedFiles = target.files.map(file => {
        const proposed = changes.find(change => change.path === file.name);
        return proposed ? { ...file, content: proposed.after } : file;
      }).concat(changes.filter(change => !target.files.some(file => file.name === change.path)).map(change => ({ id: `review:${change.path}`, name: change.path, lang: inferLang(change.path), content: change.after })));
      for (const change of changes) {
        if (change.after.startsWith("data:") || !formatting.formatterForFile(change.path)) continue;
        try {
          formattedAfter.set(change.path, (await formatting.formatCode(change.after, change.path, change.after.length, { projectFiles: proposedFiles })).formatted);
        } catch { formattingSkipped.push(change.path); }
      }
    }
    const applied = new Map(changes.map(change => [change.path, formattedAfter.get(change.path) ?? change.after]));
    setProjects(previous => previous.map(project => project.id !== target.id ? project : {
      ...project,
      files: project.files.map(file => applied.has(file.name) ? { ...file, content: applied.get(file.name)! } : file)
        .concat(changes.filter(change => !project.files.some(file => file.name === change.path)).map(change => ({ id: crypto.randomUUID(), name: change.path, lang: inferLang(change.path), content: applied.get(change.path) ?? change.after }))),
    }));
    const appliedPaths = new Set(changes.map(change => change.path));
    const remaining = pendingReview.changes.filter(change => !appliedPaths.has(change.path));
    setPendingReview(remaining.length ? { ...pendingReview, changes: remaining } : null);
    setReviewIndex(index => Math.min(index, Math.max(0, remaining.length - 1)));
    if (pendingReview.source === "agent") {
      const notFormattedCount = changes.length - formattedAfter.size;
      setFormatStatus(notFormattedCount
        ? `Accepted ${changes.length} AI change(s); formatted ${formattedAfter.size}, skipped ${notFormattedCount} unsupported or invalid file(s).`
        : `Accepted and formatted ${formattedAfter.size} AI change(s).`);
    }
  };

  const openWorkbenchPanel = (type: string, projectId?: string) => {
    if (playgroundMode && type === "settings") {
      setShowProjectSettings(true);
      return;
    }
    if (projectId) {
      setWorkbenchPanelRequest({ type, projectId, requestId: crypto.randomUUID() });
      try { localStorage.setItem("runium:view:" + projectId, "advanced"); } catch { /* optional preference */ }
      if (playgroundMode) setPlaygroundMode(false);
      return;
    }
    if (playgroundMode) {
      setPlaygroundMode(false);
      window.setTimeout(() => window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: type })), 100);
    } else window.dispatchEvent(new CustomEvent("lycium-workbench-open-panel", { detail: type }));
  };
  const handleActiveWorkbenchPanelChange = useCallback((panelId: string | null, type: string | null) => {
    if (panelId && type === "editor") {
      activeEditorInstanceRef.current = panelId;
      const fileId = editorActiveFileIdsRef.current.get(panelId);
      if (fileId) selectFile(fileId);
    }
  }, [activeProjectId]);
  const suspendInactivePreview = React.useCallback(() => {
    if (previewStopped) return;
    setPreviewStopped(true, "inactivity limit");
    setLogs((previous) => [...previous.slice(-49), { level: "warn", text: "Preview suspended after being inactive for 10 minutes. Run it again to resume.", time: new Date().toLocaleTimeString([], { hour12: false }) }]);
  }, [previewStopped]);

  const submitDebugCommand = (command: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    if (command === "clear") { logsRef.current = []; setLogs([]); return; }
    if (command === "help") {
      setLogs((previous) => [...previous.slice(-49), { level: "log", time, text: "Commands: clear, files, run — or evaluate JavaScript in the preview." }]);
      return;
    }
    if (command === "files") {
      setLogs((previous) => [...previous.slice(-49), { level: "log", time, text: activeProject.files.map((file) => file.name).join("  ") || "No project files." }]);
      return;
    }
    if (command === "run") { triggerRun(); return; }
    iframeRef.current?.contentWindow?.postMessage({ type: "lycium-repl", token: sessionToken, code: command }, "*");
  };

  const problems: CodeStudioProblem[] = [
    ...syntaxDiagnostics.map((diagnostic, index) => ({ id: `syntax-${diagnostic.fileId}-${diagnostic.line}-${index}`, kind: "Syntax", location: `${diagnostic.fileName}:${diagnostic.line}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...projectDiagnostics.map((diagnostic, index) => ({ id: `module-${diagnostic.fileId}-${diagnostic.line}-${index}`, kind: "Module", location: `${diagnostic.fileName}:${diagnostic.line}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...typeDiagnostics.map((diagnostic, index) => ({ id: `type-${diagnostic.fileId}-${diagnostic.code}-${diagnostic.line}-${index}`, kind: `TypeScript ${diagnostic.code}`, location: `${diagnostic.fileName}:${diagnostic.line}:${diagnostic.column}`, message: diagnostic.message, severity: "error" as const, onSelect: () => openSyntaxLocation(diagnostic) })),
    ...logs.filter((entry) => entry.level === "error").map((entry, index) => ({ id: `runtime-${entry.time}-${index}`, kind: "Runtime", location: entry.fileName ? `${entry.fileName}:${entry.line ?? "?"}` : "Preview", message: entry.text, severity: "error" as const, onSelect: () => openConsoleLocation(entry) })),
  ];

  const renderWorkbenchPanel = ({ type, instanceId, visible, onClose, simpleActions }: { type: string; instanceId: string; visible: boolean; onClose: () => void; simpleActions?: SimpleExplorerActions }): React.ReactNode => {
    if (activeProject.files.some(file => file.unloaded) && ["git", "terminal", "python", "tests", "build-output", "step-debugger"].includes(type)) return <ProjectSourcePanel visible={visible} load={() => loadProjectBodies(activeProject.id)} />;
    if (type === "explorer") return <aside className={"cp-explorer cp-dock-panel" + (instanceId === "vibe-explorer" ? " is-vibe-explorer" : "")} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); dropPaths(readExplorerDrop(event), ""); }}>
      <div className="cp-explorer-heading"><span>Explorer</span><span className="cp-explorer-summary" aria-label="Explorer summary">{explorerFolders.length} {explorerFolders.length === 1 ? "folder" : "folders"}</span><button type="button" className="cp-icon-btn" onClick={() => setShowSearch(value => !value)} title="Search files" aria-label="Search files"><Search size={15} /></button></div>
      <div className="cp-explorer-toolbar">
        <button type="button" className="cp-explorer-root" aria-expanded={!collapsedExplorerSections.root} onClick={() => setCollapsedExplorerSections(current => ({ ...current, root: !current.root }))}>
          {collapsedExplorerSections.root ? <ChevronRight size={15} /> : <ChevronDown size={15} />}<span>{activeProject.name}</span>
        </button>
        <div className="cp-explorer-root-actions">
          <button type="button" className="cp-icon-btn" title="New file" aria-label="New file" onClick={() => { setCollapsedExplorerSections({}); setNewFileName(""); setCreatingFile(true); }}><FilePlus size={16} /></button>
          <button type="button" className="cp-icon-btn" title="New folder" aria-label="New folder" onClick={() => { setCollapsedExplorerSections({}); setNewFolderName(""); setCreatingFolder(true); }}><FolderPlus size={16} /></button>
          <button type="button" className="cp-icon-btn" title="Refresh Explorer" aria-label="Refresh Explorer" onClick={revealExplorerFile}><RefreshCw size={15} /></button>
          <button type="button" className="cp-icon-btn" title="Collapse all folders" aria-label="Collapse all folders" onClick={() => setCollapsedFolders(Object.fromEntries(explorerFolders.map(folder => [folder, true])))}><ChevronsDownUp size={15} /></button>
          <button ref={addMenuTriggerRef} type="button" onClick={event => { setAddMenuPosition(explorerMenuPosition(event.currentTarget.getBoundingClientRect())); setShowAddMenu(menu => !menu); }} className="cp-icon-btn" title="Explorer actions" aria-label="Explorer actions" aria-haspopup="menu" aria-expanded={showAddMenu} aria-controls="cp-explorer-add-menu"><MoreVertical size={15} /></button>
        </div>
        {showAddMenu && createPortal(<div ref={addMenuRef} id="cp-explorer-add-menu" className="cp-file-overflow-panel cp-explorer-add-menu" style={{ ...addMenuPosition, width: 180 }} role="menu" aria-label="Explorer actions">
          <button type="button" role="menuitem" onClick={() => { setSelectionMode(!selectionMode); setSelectedPaths([]); setShowAddMenu(false); }}>{selectionMode ? "Finish selection" : "Select paths"}</button>
          <button type="button" role="menuitem" onClick={() => { setCollapsedFolders({}); setShowAddMenu(false); }}>Expand all folders</button>
          <button type="button" role="menuitem" onClick={() => { setCollapsedFolders(Object.fromEntries(explorerFolders.map(folder => [folder, true]))); setShowAddMenu(false); }}>Collapse all folders</button>
          <button type="button" role="menuitemcheckbox" aria-checked={showHiddenExplorerFiles} onClick={() => { setShowHiddenExplorerFiles(value => !value); setShowAddMenu(false); }}>Show hidden files {showHiddenExplorerFiles ? "✓" : ""}</button>
          <button type="button" role="menuitem" onClick={() => { setShowAddMenu(false); fileUploadRef.current?.click(); }}><Upload size={13} />Upload Files</button>
          <button type="button" role="menuitem" onClick={() => { setShowAddMenu(false); folderUploadRef.current?.click(); }}><Folder size={13} />Upload Folder</button>
          <button type="button" role="menuitem" onClick={() => { setShowAddMenu(false); void connectLocalFolder(); }}><Folder size={13} />Connect local folder</button>
          <button type="button" role="menuitem" onClick={() => { setShowAddMenu(false); archiveUploadRef.current?.click(); }}><FolderDown size={13} />Import ZIP</button>
        </div>, document.body)}
      </div>
      {localDirectoryConnection?.projectId === activeProject.id && <section className="cp-explorer-toolbar" aria-label="Connected local folder">
        <span>Connected folder: <strong>{localDirectoryConnection.name}</strong></span>
        <button type="button" onClick={() => { void syncLocalFolder(); }}>Save changes to folder</button>
        <button type="button" onClick={() => { void reloadLocalFolder(); }}>Reload from folder</button>
        {localDirectoryConflicts.length > 0 && <button type="button" onClick={() => { void syncLocalFolder(true); }}>Overwrite external changes</button>}
        <button type="button" onClick={disconnectLocalFolder}>Disconnect</button>
      </section>}
      {localDirectoryNotice && <p className="cp-explorer-toolbar" role="status">{localDirectoryNotice}</p>}
      {showSearch && <section className="cp-project-search" aria-label="Search project files">
        {searchError && <p role="alert">{searchError}</p>}
        <input autoFocus type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search files…" aria-label="Search project files" />
        <div className="cp-search-options"><label><input type="checkbox" checked={searchCaseSensitive} onChange={(event) => setSearchCaseSensitive(event.target.checked)} />Match case</label><label><input type="checkbox" checked={searchRegex} onChange={(event) => setSearchRegex(event.target.checked)} />Regex</label></div>
        <StudioSearchFilters filters={filters} /><div className="cp-search-replace"><input type="text" value={replaceQuery} onChange={(event) => setReplaceQuery(event.target.value)} placeholder="Replace with…" aria-label="Replace with" /><StudioReplaceReview loadProjectSource={() => loadProjectBodies(activeProject.id)} project={activeProject} options={searchOptions} replacement={replaceQuery} disabled={!searchResults.length} onApply={applySearchReview} /></div>
        <div className="cp-project-search-results" role="list" aria-live="polite">{searchResults.slice(0, 100).map((result) => <button type="button" role="listitem" key={`${result.file.id}-${result.from}`} onClick={() => openSearchResult(result)}><strong>{result.file.name}:{result.line}</strong><span>{result.snippet}</span></button>)}{searchLoading ? <small role="status">Searching…</small> : searchQuery.trim() && !searchResults.length && <small>No matches</small>}</div>
      </section>}
      <input ref={fileUploadRef} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
      <input ref={(node) => { folderUploadRef.current = node; node?.setAttribute("webkitdirectory", ""); }} hidden type="file" multiple onChange={(event) => { void uploadFiles(event.currentTarget.files); event.currentTarget.value = ""; }} />
      {importController && <button type="button" className="cp-btn" onClick={() => importController.abort()}>Cancel import</button>}
      <input ref={archiveUploadRef} hidden type="file" accept=".zip,application/zip" onChange={(event) => { void importArchive(event.currentTarget.files?.[0]).catch((error: unknown) => studioAlert(error instanceof Error ? error.message : "The ZIP archive could not be imported.")); event.currentTarget.value = ""; }} />
      {creatingFolder && <input className="cp-explorer-create-input" type="text" autoFocus placeholder="src" value={newFolderName} onChange={(event) => setNewFolderName(event.target.value)} onBlur={commitNewFolder} onKeyDown={(event) => { if (event.key === "Enter") commitNewFolder(); if (event.key === "Escape") { setCreatingFolder(false); setNewFolderName(""); } }} />}
      {creatingFile && <input className="cp-explorer-create-input" type="text" autoFocus placeholder="src/utils.js" value={newFileName} onChange={(event) => setNewFileName(event.target.value)} onBlur={commitNewFile} onKeyDown={(event) => { if (event.key === "Enter") commitNewFile(); if (event.key === "Escape") { setCreatingFile(false); setNewFileName(""); } }} />}
      <div className="cp-explorer-tree" role="tree" aria-label="Project files" onKeyDown={(event) => {
        if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const controls = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(".cp-folder-button, .cp-file-name-open, .cp-explorer-section")];
        const current = controls.indexOf(event.target as HTMLButtonElement);
        if (current < 0 || !controls.length) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          const button = event.target as HTMLButtonElement;
          const node = button.closest<HTMLElement>(".cp-folder-node");
          const isFolder = button.classList.contains("cp-folder-button");
          if (button.classList.contains("cp-explorer-section")) {
            if ((event.key === "ArrowRight" && button.getAttribute("aria-expanded") === "false") || (event.key === "ArrowLeft" && button.getAttribute("aria-expanded") === "true")) button.click();
            return;
          }
          if (event.key === "ArrowRight" && node && isFolder) {
            if (button.getAttribute("aria-expanded") === "false") button.click();
            else node.querySelector<HTMLElement>("[role=group] .cp-folder-button, [role=group] .cp-file-name-open")?.focus();
          } else if (event.key === "ArrowLeft") {
            if (node && isFolder && button.getAttribute("aria-expanded") === "true") button.click();
            else (isFolder ? node?.parentElement?.closest<HTMLElement>(".cp-folder-node") : node)?.querySelector<HTMLElement>(":scope > .cp-folder-row .cp-folder-button")?.focus();
          }
          return;
        }
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? controls.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + controls.length) % controls.length;
        controls[next]?.focus();
      }}>
        {!collapsedExplorerSections.root && (["project", "packages", "config"] as const).map(section => {
          const folders = explorerFolders.filter(folder => !folder.includes("/") && explorerFileSection(folder) === section);
          const rootFiles = files.filter(file => !file.name.includes("/") && (showHiddenExplorerFiles || !isHiddenExplorerPath(file.name)) && explorerFileSection(file.name) === section).sort((a, b) => a.name.localeCompare(b.name));
          if (!folders.length && !rootFiles.length) return null;
          const collapsed = Boolean(collapsedExplorerSections[section]);
          return <React.Fragment key={section}>
            {section !== "project" && <button type="button" className="cp-explorer-section" aria-expanded={!collapsed} onClick={() => setCollapsedExplorerSections(current => ({ ...current, [section]: !current[section] }))}>
              {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}{section === "packages" ? "Package files" : "Config files"}
            </button>}
            {!collapsed && <>{folders.map(folder => renderFolder(folder, simpleActions))}
              {<ExplorerFilePage files={rootFiles} activeId={activeFile.id} render={file => <div key={file.id} className="cp-file-row" role="treeitem" aria-selected={activeFile.id === file.id}>
                {selectionMode && <input type="checkbox" aria-label={`Select file ${file.name}`} checked={selectedPaths.includes(file.name)} onChange={() => togglePathSelection(file.name)} />}
                <div className={`cp-file-btn cp-file-entry${activeFile.id === file.id ? " is-active" : ""}`} draggable onDragStart={event => startExplorerDrag(event, file.name, selectedPaths)} title="Drag to move; use file actions to rename">{renderFileLabel(file, simpleActions)}</div>
                {renderFileActions(file, simpleActions)}
              </div>} />}
            </>}
          </React.Fragment>;
        })}
      </div>
      <div className={"cp-explorer-utilities" + (instanceId === "vibe-explorer" && !selectionMode ? " is-compact" : "")}>
      {instanceId === "vibe-explorer" ? <details className="rn-vibe-explorer-assets">
        <summary>Assets</summary><CodeStudioAssetsPanel activeProject={activeProject} updateProject={updater => { rememberFileOperation(activeProject); updateProject(updater); }} />
      </details> : <CodeStudioAssetsPanel activeProject={activeProject} updateProject={updater => { rememberFileOperation(activeProject); updateProject(updater); }} />}
      {selectionMode && <div className="cp-explorer-toolbar">
        <button type="button" className="cp-btn" onClick={() => { setSelectionMode(false); setSelectedPaths([]); }}>Finish selection</button>
        <button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("copy")}>Copy</button><button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("move")}>Move</button><button type="button" disabled={!selectedPaths.length} onClick={() => applySelection("delete")}>Delete</button>
      </div>}
      </div>
    </aside>;

    if (type === "editor") return <CodeStudioEditorGroup
      projectId={activeProject.id}
      key={`${activeProject.id}:${instanceId}`}
      instanceId={instanceId}
      onGroupStateChange={recordEditorGroup}
      onMove={(sourceInstanceId, fileId) => window.dispatchEvent(new CustomEvent("runium-editor-tab-moved", { detail: { projectId: activeProject.id, instanceId: sourceInstanceId, fileId } }))}
      onOpenInGroup={(targetInstanceId, fileId) => setEditorNavigation({ sequence: ++editorNavigationSequenceRef.current, fileId, targetInstanceId })}
      getOtherGroups={(currentId) => [...editorInstancesRef.current].filter(id => id !== currentId)}
      onSplit={(editorInstanceId, direction) => window.dispatchEvent(new CustomEvent("lycium-workbench-split-editor", { detail: { instanceId: editorInstanceId, direction } }))}
      files={files}
      initialFileId={activeFile.id}
      navigation={editorNavigation}
      onRegister={registerEditor}
      onUnregister={unregisterEditor}
      onFocus={focusEditor}
      onActiveFileChange={selectEditorFile}
      isDirty={isFileDirty}
      renderEditor={(file, editorInstanceId, isActive, focusRequest) => renderEditor(file, editorInstanceId, isActive, focusRequest)}
    />;

    if (type === "preview") return <PreviewInactivityGuard visible={visible} onSuspend={suspendInactivePreview}><div className="cp-right-pane cp-dock-panel">
      <WorkbenchInlineHeader><PanelToolbar label="Preview controls" className="cp-preview-toolbar">
        <span className={`cp-preview-state${(nativeRuntime.active ? !nativeRuntime.preview : previewStopped) ? " is-stopped" : ""}`}><i aria-hidden="true" />{(nativeRuntime.active ? !nativeRuntime.preview : previewStopped) ? "Stopped" : "Live"}</span>
        <form className="cp-preview-path" onSubmit={(event) => { event.preventDefault(); navigatePreview(previewPath); }}><input className="cp-preview-location" aria-label="Preview path" value={previewPath} onChange={(event) => setPreviewPath(event.target.value)} onBlur={(event) => navigatePreview(event.target.value)} /></form>
        <PanelIconButton label="Restart Preview" onClick={triggerRun}><RefreshCw size={14} /></PanelIconButton>
        <PanelIconButton label="Stop Preview" onClick={() => { if (nativeRuntime.active) void nativeRuntime.stopAll(); else setPreviewStopped(true); }} disabled={nativeRuntime.active ? !nativeRuntime.preview : previewStopped}><Square size={13} /></PanelIconButton>
        <CodeStudioPreviewSize {...{ viewport, setViewport, viewportHeight, setViewportHeight }} />
        <PanelIconButton label="Expand preview" onClick={() => setPreviewFullscreen(true)}><Maximize2 size={14} /></PanelIconButton>
        <PreviewThumbnailMenu projectId={activeProject.id} frameRef={iframeRef} metaRef={previewMetaRef} token={sessionToken} srcDoc={srcDoc} revision={thumbnailRevision} native={nativeRuntime.active}>
          {previewFailure && <button type="button" className="cs-panel-overflow-item" onClick={() => {
            const report = previewFailureRef.current;
            if (report) downloadFile({ id: report.id, name: "preview-diagnostics.json", lang: "js", content: JSON.stringify(report, null, 2) });
          }}><Download size={13} />Download last preview failure</button>}
          <button type="button" className="cs-panel-overflow-item" aria-pressed={inspectionMode} onClick={() => { const next = !inspectionMode; setInspectionMode(next); iframeRef.current?.contentWindow?.postMessage({ type: "lycium-inspect-mode", token: sessionToken, enabled: next }, "*"); }}><ScanSearch size={13} />{inspectionMode ? "Stop inspecting" : "Inspect element"}</button>
          <button type="button" className="cs-panel-overflow-item" onClick={() => openWorkbenchPanel("network")}><Network size={13} />Network Inspector{networkEntries.length ? ` (${networkEntries.length})` : ""}</button>
          <button type="button" className="cs-panel-overflow-item" onClick={() => setPreviewDark((dark) => !dark)}><Monitor size={13} />Switch to {previewDark ? "light" : "dark"} canvas</button>
        </PreviewThumbnailMenu>
        <button type="button" className="cp-icon-btn" aria-label="Open in new tab" title="Open in new tab" onClick={() => { if (nativeRuntime.active) { if (nativeRuntime.preview) window.open(nativeRuntime.preview, "_blank", "noopener,noreferrer"); else setShowProjectSettings(true); } else openStandalonePreview(); }}><ExternalLink size={13} /></button>
      </PanelToolbar></WorkbenchInlineHeader>
      <div className="cp-preview-wrap" data-runium-preview-slot={previewFullscreen ? undefined : ""} style={{ background: previewDark ? "#101010" : "#e5e5e5" }} />
      {(nativeRuntime.active ? !nativeRuntime.preview : previewStopped) && <div className="cp-preview-stopped"><span>Preview stopped · Run to resume</span><button type="button" className="cp-btn cp-btn-primary" onClick={triggerRun}><Play size={13} />Run preview</button></div>}
    </div></PreviewInactivityGuard>;

    if (type === "debug-console") return <CodeStudioDebugConsole entries={logs} clearOnRun={clearOnRun} onClearOnRunChange={setClearOnRun} onClear={() => { logsRef.current = []; setLogs([]); }} onOpenLocation={openConsoleLocation} onCommand={submitDebugCommand} />;

    if (type === "build-output") return <section className="cp-build-workspace" aria-label="Build workspace">{nativeRuntime.active && <NativeProcessOutput runtime={nativeRuntime}/>}<CodeStudioBuildOutput entries={buildOutput} buildState={buildState} onClear={() => setBuildOutput([])} onOpenLocation={(entry) => openConsoleLocation({ ...entry, level: "error" })} />
      <CodeStudioBuildExtras activeProject={activeProject} inspectedBuildGraph={inspectedBuildGraph} setInspectedBuildGraph={setInspectedBuildGraph} setFormatStatus={setFormatStatus} selectedBuildEntries={selectedBuildEntries} setSelectedBuildEntries={setSelectedBuildEntries} buildingEntries={buildingEntries} setBuildingEntries={setBuildingEntries} entryBuildResults={entryBuildResults} setEntryBuildResults={setEntryBuildResults} entryBuildNotice={entryBuildNotice} setEntryBuildNotice={setEntryBuildNotice} entryBuildController={entryBuildController} executions={executions} onPreviewEntry={entry => { setRunProject({ ...activeProject, entryFile: entry }); setPreviewStopped(false); setRunKey(key => key + 1); }} /></section>;

    if (type === "problems") return <CodeStudioProblemsPanel problems={problems} serviceError={languageServiceError} onAskVibe={problem => { const file = findVibeContextFile(activeProject, problem.location); if (file) void askVibe(file.id, "diagnostic", problem.kind, problem.location + "\n" + problem.message); }} onFixAll={() => { void fixAllAutoFixableProblems(); }} />;

    if (type === "network") return <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0, overflow: "auto" }}><CodeStudioNetworkPanel entries={networkEntries} onClear={() => setNetworkEntries([])} />
      <div className="cp-network-performance" style={{ flex: "0 0 auto", maxHeight: "50%", overflow: "auto", background: "var(--rn-surface)", color: "var(--rn-text)", borderTop: "1px solid var(--rn-border)", padding: 6 }}>
      <details><summary>Runtime performance events ({performanceEntries.length})</summary>
        <p>Browser-observed navigation, paint and long tasks where supported. Not a CPU profiler.</p>
        <button type="button" onClick={() => setPerformanceEntries([])}>Clear events</button>
        {performanceEntries.map((entry, index) => <p key={index}>{entry.metric} · {entry.name} · {entry.durationMs} ms at {entry.startMs} ms</p>)}
      </details></div></div>;

    if (type === "dom-inspector") return <section className="cp-inspection-result cp-dock-panel" aria-label="DOM Inspector"><header><strong>DOM Inspector</strong><button type="button" className="cp-btn" onClick={() => setInspectionResult(null)}>Clear result</button></header>
      <p>Choose Inspect in the Preview panel, then select an element. Inspection data stays in this browser.</p>{inspectionResult ? <pre>{JSON.stringify(inspectionResult, null, 2)}</pre> : <small>No element selected.</small>}
    </section>;

    if (type === "tests") return <CodeStudioTestsPanel key={activeProject.id} project={activeProject} onAskVibe={(result, revision) => { const file = findVibeContextFile(activeProject, testVibeContextPath(result)); if (file) void askVibe(file.id, "test", (result.passed ? "Passed · " : "Failed · ") + result.name, result.error ?? "Test passed" + (result.durationMs === undefined ? "." : " in " + result.durationMs + " ms."), revision); }} onLocation={location => {
      const file = files.find(item => item.name === location.fileName);
      if (!file) return;
      openFile(file.id);
      const from = file.content.split("\n").slice(0, location.line - 1).reduce((total, line) => total + line.length + 1, 0) + location.column - 1;
      setSearchSelection({ fileId: file.id, from, to: from, id: Date.now() });
    }} onCreateTestFile={() => {
      const existing = activeProject.files.find(file => file.name === "example.test.ts");
      if (existing) { openFile(existing.id); return; }
      const next = writeProjectText(activeProject, "example.test.ts", ""); updateProject(() => next);
      const created = next.files.find(file => file.name === "example.test.ts"); if (created) openFile(created.id);
    }} />;
    if (type === "git") return <Suspense fallback={<RuniumSpinner label="Loading Git…" />}><CodeStudioGitPanel key={activeProject.id} project={activeProject} onPersistProject={() => flushLocal()} onAskVibe={(path, before, after) => { const file = activeProject.files.find(f => f.name === path && f.content === after); if (file) void askVibe(file.id, "git", "Working diff against HEAD", "Before (HEAD):\n" + before.slice(0, 9000) + "\nAfter (working tree):\n" + after.slice(0, 9000)); else setLectureDemoStatus("The diff source changed or is unavailable. Compare again."); }} getProject={() => projectsRef.current.find(p => p.id === activeProject.id) ?? activeProject} onClone={async next => {
      await persistGitProject(next, projectsRef, setProjects, flushLocal, true); setActiveProjectId(next.id); setActiveFileId(next.files[0]?.id ?? "");
      setRunProject(next); setPreviewStopped(false); setRunKey(key => key + 1);
    }} onCheckout={async next => {
      await saveProjectSnapshot(activeProject);
      await persistGitProject(next, projectsRef, setProjects, flushLocal, false); setActiveFileId(next.files[0].id); setRunProject(next); setPreviewStopped(false); setRunKey(key => key + 1);
    }} /></Suspense>;
    if (type === "python") return <Suspense fallback={<RuniumSpinner label="Loading Python tools…" />}><CodeStudioPythonPanel key={activeProject.id} project={activeProject} onChange={next => updateProject(() => next)} /></Suspense>;
    if (type === "dependencies") return <section className="cp-dependencies cp-dock-panel" aria-label="Dependencies"><header><strong>Preview dependencies</strong><span>{activeProject.packages.length}</span></header>
      <details><summary>Resolution report</summary>
        {inspectStudioDependencies(activeProject).packages.map(item => <p key={item.name}>{item.name} · {item.requested} · {item.resolution} · {item.source}</p>)}
        {inspectStudioDependencies(activeProject).errors.map(error => <p key={error} role="alert">{error}</p>)}
        {(inspectStudioDependencies(activeProject).transitive ?? []).map(dep => <p key={dep.parent + ":" + dep.kind + ":" + dep.name}>
          {dep.parent} → {dep.name}@{dep.requested} · {dep.kind} · {dep.status}
        </p>)}
        <p>CDN declarations are resolved in the browser. No packages are installed.</p>
        {Object.entries(activeProject.browserPackageLock ?? {}).map(([name, entry]) => <p key={name}>{name}@{entry.version} · {entry.license ?? "License not provided"} · direct CDN lock</p>)}
      </details>
      <form onSubmit={event => {
        event.preventDefault(); setResolvingPackages(true); setPackageResolution(""); setPackageResults([]);
        void import("../../runtime/codeStudioBrowserPackages").then(({ discoverBrowserPackages }) => discoverBrowserPackages(packageSearch, AbortSignal.timeout(15000)))
          .then(setPackageResults).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Search failed."))
          .finally(() => setResolvingPackages(false));
      }}>
        <input aria-label="Search npm packages" value={packageSearch} onChange={event => setPackageSearch(event.target.value)} placeholder="Search npm packages" />
        <button disabled={resolvingPackages || !packageSearch.trim()}>Search</button>
      </form>
      <h4 className="cp-dependencies-subheading">Project packages <span>{activeProject.packages.length}</span></h4>
      {activeProject.packages.map((pkg) => <div key={pkg}><code>{pkg}</code><button type="button" onClick={() => updateProject((project) => ({ ...project, packages: project.packages.filter((entry) => entry !== pkg) }))} aria-label={`Remove ${pkg}`}>Remove</button></div>)}
      {packageResults.map(pkg => <div key={pkg.name}><strong>{pkg.name}@{pkg.version}</strong> · {pkg.license ?? "License not provided"}
        <small>{pkg.description}</small>
        <button type="button" onClick={() => updateProject(project => ({ ...project, packages: [...project.packages.filter(p => p !== pkg.name && !p.startsWith(pkg.name + "@")), pkg.name + "@" + pkg.version], browserPackageLock: undefined, browserTypeFiles: undefined }))}>Add version</button>
      </div>)}
      <details className="cp-dependency-tools"><summary>Resolution and package tools</summary>
      <button type="button" disabled={resolvingPackages} onClick={() => {
        const project = activeProject;
        setResolvingPackages(true); setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ resolveBrowserPackages }) => resolveBrowserPackages(project))
          .then(browserPackageLock => {
            setProjects(current => current.map(item => item.id === project.id && JSON.stringify(item.packages) === JSON.stringify(project.packages) ? { ...item, browserPackageLock, browserTypeFiles: undefined } : item));
            setPackageResolution("Direct browser versions resolved. Save the project to retain the lock.");
          }).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Resolution failed."))
          .finally(() => setResolvingPackages(false));
      }}>{resolvingPackages ? "Resolving…" : "Resolve and lock browser versions"}</button>
      <button type="button" onClick={() => {
        setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ validateFrozenBrowserLock }) => {
          validateFrozenBrowserLock(activeProject);
          setPackageResolution("Saved browser lock is valid. No registry requests made.");
        }).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Lock validation failed."));
      }}>Validate saved lock</button>
      <button type="button" disabled={resolvingPackages} onClick={() => {
        setResolvingPackages(true); setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ auditBrowserLock }) => auditBrowserLock(activeProject, AbortSignal.timeout(30000)))
          .then(result => setPackageResolution(`Registry metadata matched for ${result.packages.length} packages. CDN bytes were not verified.`))
          .catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Registry audit failed."))
          .finally(() => setResolvingPackages(false));
      }}>Audit lock with npm registry</button>
      <button type="button" disabled={resolvingPackages || !Object.keys(activeProject.browserPackageLock ?? {}).length} onClick={() => {
        const project = activeProject;
        setResolvingPackages(true); setPackageResolution("");
        void import("../../runtime/codeStudioBrowserPackages").then(({ fetchBrowserTypeFiles }) =>
          fetchBrowserTypeFiles(project.browserPackageLock ?? {}, AbortSignal.timeout(30000)))
          .then(browserTypeFiles => {
            setProjects(current => current.map(item => item.id === project.id && item.browserPackageLock === project.browserPackageLock ? { ...item, browserTypeFiles } : item));
            setPackageResolution("Read-only declaration snapshots downloaded.");
          }).catch((error: unknown) => setPackageResolution(error instanceof Error ? error.message : "Declaration download failed."))
          .finally(() => setResolvingPackages(false));
      }}>Download package types</button>
      </details>
      {packageResolution && <p role="status">{packageResolution}</p>}
      <p>These packages are resolved by the preview import map. Package installation and arbitrary npm scripts are not available in this browser runtime.</p>
      {addingPkg ? <form onSubmit={(event) => { event.preventDefault(); commitNewPkg(); }}><input autoFocus value={newPkgName} onChange={(event) => setNewPkgName(event.target.value)} onBlur={commitNewPkg} placeholder="package-name" aria-label="New package name" /></form> : <button type="button" onClick={() => { setAddingPkg(true); setNewPkgName(""); }}>+ Add package</button>}
    </section>;

    if (type === "history") return <section className="cp-history-panel cp-dock-panel" aria-label="Project History"><header><strong>Project History</strong><button type="button" className="cp-btn" disabled={savingSnapshot} onClick={() => { void saveSnapshot(snapshotName, snapshotDescription).catch(() => setSaveState("error")); }}>Save snapshot</button></header>
      <details className="cp-history-create"><summary>Name this snapshot</summary>
      <label>Name <input aria-label="New snapshot name" value={snapshotName} onChange={event => setSnapshotName(event.target.value)} maxLength={100} placeholder="Optional name" disabled={savingSnapshot} /></label>
      <label>Description <textarea aria-label="New snapshot description" value={snapshotDescription} onChange={event => setSnapshotDescription(event.target.value)} maxLength={500} placeholder="What changed?" disabled={savingSnapshot} /></label>
      </details>
<details className="cp-history-settings"><summary>History retention</summary><label><RuniumSelect aria-label="Project history retention" value={historyRetention} onChange={event => {
        const retention = Number(event.target.value);
        try { setProjectSnapshotRetention(retention); setHistoryRetention(retention); void trimProjectSnapshotHistory(activeProject.id).then(setSnapshots).catch(() => setSaveState("error")); }
        catch { setSaveState("error"); }
      }}><option value={10}>10 revisions</option><option value={25}>25 revisions</option><option value={50}>50 revisions</option></RuniumSelect></label></details>
      <p>Automatic and named revisions are stored in this browser. Browser storage limits still apply.</p>
      {previewingSnapshotId && <p role="status">Previewing revision “{snapshots.find(snapshot => snapshot.id === previewingSnapshotId)?.label || activeProject.name}”. The editor and saved project are unchanged. <button type="button" onClick={returnToCurrentPreview}>Return to current preview</button></p>}
      {snapshots.length ? <div className="cp-history-timeline">{[...snapshots].sort((a, b) => b.createdAt - a.createdAt).map(snapshot => <article key={snapshot.id}>
        <div className="cp-history-revision"><span className="cp-history-marker" aria-hidden="true" /><div><strong>{snapshot.label || snapshot.projectName}</strong><span>{new Date(snapshot.createdAt).toLocaleString()} · {snapshot.kind === "manual" ? "Named snapshot" : "Automatic snapshot"} · {snapshot.project.files.length} files</span></div>
          <details className="cp-history-revision-menu"><summary aria-label={`Actions for ${snapshot.label || snapshot.projectName}`}>•••</summary><div>
            <button type="button" aria-pressed={compareSnapshotId === snapshot.id} onClick={() => setCompareSnapshotId(current => current === snapshot.id ? null : snapshot.id)}>{compareSnapshotId === snapshot.id ? "Hide diff" : "Compare"}</button>
            <button type="button" aria-pressed={inspectSnapshotId === snapshot.id} onClick={() => setInspectSnapshotId(current => current === snapshot.id ? null : snapshot.id)}>{inspectSnapshotId === snapshot.id ? "Hide source" : "Inspect source"}</button>
            <button type="button" aria-pressed={previewingSnapshotId === snapshot.id} onClick={() => previewingSnapshotId === snapshot.id ? returnToCurrentPreview() : previewSnapshot(snapshot)}>{previewingSnapshotId === snapshot.id ? "Stop revision preview" : "Preview revision"}</button>
            <button type="button" onClick={() => downloadArchive(snapshot.projectName, snapshot.project.files, snapshot.project.folders ?? [])}>Export revision ZIP</button>
            <button type="button" onClick={() => { void forkSnapshot(snapshot); }}>Fork revision</button>
            <button type="button" onClick={() => restoreSnapshot(snapshot)}>Restore revision</button>
          </div></details>
        </div>
        <details className="cp-history-revision-edit"><summary>Edit revision details</summary><label>Name <input aria-label={`Name for snapshot ${snapshot.id}`} defaultValue={snapshot.label ?? ""} maxLength={100} onBlur={event => { void editSnapshotDetails(snapshot, event.target.value, snapshot.description ?? "").catch(() => setSaveState("error")); }} /></label><label>Description <textarea aria-label={`Description for snapshot ${snapshot.id}`} defaultValue={snapshot.description ?? ""} maxLength={500} onBlur={event => { void editSnapshotDetails(snapshot, snapshot.label ?? "", event.target.value).catch(() => setSaveState("error")); }} /></label></details>
        {inspectSnapshotId === snapshot.id && <section aria-label={`Source files in ${snapshot.label || snapshot.projectName}`}>{snapshot.project.files.map(file => <details key={file.id}><summary>{file.name}</summary>{file.content.startsWith("data:") ? <p>Binary asset ({file.content.length.toLocaleString()} encoded characters)</p> : <pre>{file.content}</pre>}</details>)}</section>}
        {compareSnapshotId === snapshot.id && <CodeStudioRevisionComparison key={snapshot.id} before={snapshot.project} after={activeProject} changes={snapshotDiff} />}
      </article>)}</div> : <small>No snapshots yet.</small>}
    </section>;

    if (type === "search") return <section className="cp-search-panel cp-dock-panel" aria-label="Project Search"><header><strong>Search</strong><button type="button" className="cp-icon-button" title="Match case" aria-label="Match case" aria-pressed={searchCaseSensitive} onClick={() => setSearchCaseSensitive(value => !value)}>Aa</button><button type="button" className="cp-icon-button" title="Regular expression" aria-label="Regular expression" aria-pressed={searchRegex} onClick={() => setSearchRegex(value => !value)}>.*</button></header>
      {searchError && <p role="alert">{searchError}</p>}
      <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search all project files…" aria-label="Search all project files" /><StudioSearchFilters filters={filters} /><details className="cp-search-replace-disclosure"><summary>Replace</summary><div className="cp-search-replace"><input type="text" value={replaceQuery} onChange={(event) => setReplaceQuery(event.target.value)} placeholder="Replace with…" aria-label="Replace with" /><StudioReplaceReview loadProjectSource={() => loadProjectBodies(activeProject.id)} project={activeProject} options={searchOptions} replacement={replaceQuery} disabled={!searchResults.length} onApply={applySearchReview} /></div></details>
      {searchQuery.trim() && !searchError && <p className="cp-search-count" role="status">{searchLoading ? "Searching…" : searchResults.length ? `${searchResults.length} matches across ${new Set(searchResults.map(result => result.file.id)).size} files` : "No matches"}</p>}
      <StudioSearchResults results={searchResults} onOpen={openSearchResult} />{searchLoading ? <small role="status">Searching…</small> : searchQuery.trim() && !searchResults.length && <small>No matches</small>}
    </section>;

    if (type === "settings") return <section className="cp-settings-panel cp-dock-panel" aria-label="Project Settings"><header><strong>Project Settings</strong></header>
      <StudioSettingsSearch><NativeRuntimeSettings runtime={nativeRuntime} project={activeProject}/>
      <fieldset><legend>General</legend>
        <label>Default development view <RuniumSelect value={defaultSimple ? "simple" : "advanced"} onChange={event => setDefaultSimpleState(event.target.value === "simple")}><option value="simple">Simple Dev</option><option value="advanced">Pro Dev</option></RuniumSelect></label>
        <label><input type="checkbox" checked={advancedOnSmallScreens} onChange={event => setAdvancedOnSmallScreens(event.target.checked)} /> Allow Pro Dev on phone-sized screens</label>
      </fieldset>
      <fieldset><legend>Editor</legend>
        <label><input type="checkbox" checked={wordWrap} onChange={(event) => setWordWrap(event.target.checked)} /> Word wrap</label>
        <fieldset className="cp-formatting-settings"><legend>Formatting and fixes</legend>
          <label><input type="checkbox" checked={formatOnSave} onChange={event => setFormatOnSave(event.target.checked)} /> Automatic formatting</label>
          <label><input type="checkbox" checked={formatOnPaste} onChange={event => setFormatOnPaste(event.target.checked)} /> Format on paste</label>
          <div><button type="button" onClick={() => requestFormat()}>Format document</button><button type="button" onClick={() => { void formatProjectWithPreview(); }}>Format project…</button><button type="button" onClick={() => { void fixAllAutoFixableProblems(); }}>Fix all auto-fixable problems</button></div>
          <p>Prettier reads <code>.prettierrc.json</code> or <code>package.json</code>. Python uses Ruff and SQL uses SQL Formatter. Format Project opens a review before applying changes.</p>
          {formatStatus && <p role="status">{formatStatus}</p>}
        </fieldset>
        <label>Editor theme <RuniumSelect value={editorTheme} onChange={(event) => setEditorTheme(event.target.value as "dark" | "light")}><option value="dark">Dark</option><option value="light">Light</option></RuniumSelect></label>
        <label>Font size <RuniumSelect value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))}>{[12, 13, 14, 16].map((size) => <option key={size} value={size}>{size}px</option>)}</RuniumSelect></label>
        <label>Indent using <RuniumSelect value={indentStyle} onChange={event => setIndentStyle(event.target.value as "spaces" | "tabs")}><option value="spaces">Spaces</option><option value="tabs">Tabs</option></RuniumSelect></label>
        <label>Indentation <RuniumSelect value={indentSize} onChange={event => setIndentSize(Number(event.target.value))}>{[2, 4, 8].map(size => <option key={size} value={size}>{size} spaces</option>)}</RuniumSelect></label>
      </fieldset>
      <LocalCompletionSettings />
      <fieldset><legend>Preview</legend>
        <label><input type="checkbox" checked={autoRun} onChange={(event) => setAutoRun(event.target.checked)} /> Auto-run preview after edits</label>
        <label>Preview debounce <RuniumSelect value={debounceMs} onChange={event => setDebounceMs(Number(event.target.value))}>{[100, 250, 500, 1000, 2000].map(value => <option key={value} value={value}>{value} ms</option>)}</RuniumSelect></label>
        <label>Preview viewport <RuniumSelect value={viewport} onChange={(event) => setViewport(event.target.value as typeof viewport)}><option value="100%">Responsive</option><option value="768px">Tablet · 768px</option><option value="375px">Mobile · 375px</option>{!["100%", "768px", "375px"].includes(viewport) && <option value={viewport}>Custom · {viewport}</option>}</RuniumSelect></label>
        <label>Preview document <RuniumSelect value={activeProject.previewDocument ?? ""} onChange={(event) => updateProject((project) => ({ ...project, previewDocument: event.target.value || undefined }))} disabled={!activeProject.files.some((file) => file.lang === "html")}><option value="">Automatic</option>{activeProject.files.filter((file) => file.lang === "html").map((file) => <option key={file.id} value={file.name}>{file.name}</option>)}</RuniumSelect></label>
      </fieldset>
      <fieldset><legend>Compilation</legend>
        <label><input type="checkbox" checked={Boolean(activeProject.tailwind)} onChange={(event) => updateProject((project) => ({ ...project, tailwind: event.target.checked }))} /> Tailwind utilities</label>
        <label>Tailwind mode <RuniumSelect aria-label="Tailwind mode" value={activeProject.tailwindMode ?? "runtime"} onChange={event => updateProject(project => ({ ...project, tailwindMode: event.target.value as "runtime" | "build" }))}><option value="runtime">Runtime Play CDN</option><option value="build">Build-time CSS (v4)</option></RuniumSelect></label>
      </fieldset>
      <fieldset><legend>Runtime</legend>
        <label>Entry file <RuniumSelect value={activeProject.entryFile ?? activeProject.files.find((file) => file.lang === "js")?.name ?? ""} onChange={(event) => updateProject((project) => ({ ...project, entryFile: event.target.value || undefined, previewDocument: undefined }))} disabled={!activeProject.files.some((file) => file.lang === "js")}>{activeProject.files.filter((file) => file.lang === "js" && !file.content.startsWith("data:")).map((file) => <option key={file.id} value={file.name}>{file.name}</option>)}</RuniumSelect></label>
        <small>{CODE_STUDIO_CAPABILITIES.runtime} · {CODE_STUDIO_CAPABILITIES.security}</small>
      </fieldset>
      </StudioSettingsSearch></section>;

    if (type === "step-debugger") return <Suspense fallback={<RuniumSpinner size="sm" label="Loading debugger…" />}><CodeStudioStepperPanel key={activeProject.id} project={activeProject} onLocation={location => {
      const file = activeProject.files.find(item => item.name === location.fileName);
      if (file) { setActiveFileId(file.id); openWorkbenchPanel("editor"); }
    }} /></Suspense>;
    if (type === "terminal") return nativeRuntime.active ? <NativeProcessOutput runtime={nativeRuntime}/> : <CodeStudioTerminal project={activeProject} onProjectChange={(nextProject) => updateProject(() => nextProject)} />;

    if (type === "diff-review") return <section className="cp-change-review-panel cp-dock-panel" aria-label="Change Review">
      <header><strong>{pendingReview ? `${pendingReview.title ?? "Review proposed changes"} (${pendingReview.changes.length} file(s))` : "Change Review"}</strong>{pendingReview && <div>
        {pendingReview.changes.length > 1 && <button type="button" className="cp-btn cp-btn-primary" onClick={() => { void applyReviewedChanges(pendingReview.changes.map((_, index) => index)); }}>{pendingReview.source === "formatting" ? "Apply all formatting" : pendingReview.source === "agent" ? "Accept all and format" : pendingReview.source === "typescript" ? "Apply all changes" : "Apply all fixes"}</button>}
        <button type="button" className="cp-btn" onClick={() => setPendingReview(null)}>Reject all</button>
      </div>}</header>
      {pendingReview ? <>
        <nav>{pendingReview.changes.map((change, index) => <button type="button" key={change.path} className={`cp-btn ${reviewIndex === index ? "cp-btn-active" : ""}`} onClick={() => setReviewIndex(index)}>{change.path}</button>)}</nav>
        {pendingReview.changes[reviewIndex] && <>
          <CodeStudioDiffReview before={pendingReview.changes[reviewIndex].before} after={pendingReview.changes[reviewIndex].after} />
          <footer>
            <button type="button" className="cp-btn" onClick={() => { const next = pendingReview.changes.filter((_, index) => index !== reviewIndex); setReviewIndex(Math.min(reviewIndex, Math.max(0, next.length - 1))); setPendingReview(next.length ? { ...pendingReview, changes: next } : null); }}>Reject file</button>
            <button type="button" className="cp-btn cp-btn-primary" onClick={() => { void applyReviewedChanges([reviewIndex]); }}>{pendingReview.source === "agent" ? "Accept and format" : pendingReview.source === "formatting" ? "Apply formatting" : "Apply file"}</button>
          </footer>
        </>}
      </> : <p>No proposed changes waiting for review.</p>}
    </section>;
    return <section className="cp-empty-panel cp-dock-panel" aria-label="Workspace panel"><span>Panel is unavailable.</span><button type="button" onClick={onClose}>Close</button></section>;
  };

  if (!projectsLoaded) return loadingProjectMetadata
    ? <ProjectLoadingExplorer project={loadingProjectMetadata} />
    : <RuniumSpinner fullHeight label="Loading local projects…" />;
  if (!modeLoaded || resolvedViewProjectId !== activeProjectId) return <RuniumSpinner fullHeight label="Restoring workspace view…" />;
  if (activeFile?.unloaded) return <div className="cp-loading-explorer">
    {fileLoadError ? <><p role="alert">{fileLoadError}</p><button type="button" onClick={() => {
      setFileLoadError("");
      void loadProjectBodies(activeProject.id, activeFile.id).catch(error => setFileLoadError(String(error)));
    }}>Retry loading file</button></> : <RuniumSpinner fullHeight label="Loading file…" />}
  </div>;

  const openQuickOpen = (mode: "files" | "commands", trigger: HTMLButtonElement) => {
    quickOpenReturnFocusRef.current = trigger;
    setQuickOpenMode(mode);
    setQuickOpenQuery("");
    setQuickOpenIndex(0);
    setQuickOpen(true);
  };
  const mcpHost: import("../../runtime/runiumMcpWorkspace").McpWorkspaceHost = {
    architecture: (files, path) => inspectCodeStudioArchitecture(files, path, browserPathForRoute("/code-studio/typescript-libs.json")),
    project: () => projectsRef.current.find(p => p.id === agentRuntimeRef.current.activeProjectId),
    ensureProject: () => readProjectForAgent(projectsRef.current.find(p => p.id === agentRuntimeRef.current.activeProjectId)!, knownProjectsRef.current.get(agentRuntimeRef.current.activeProjectId)),
    readFile: fileId => readFileForAgent(projectsRef.current.find(p => p.id === agentRuntimeRef.current.activeProjectId)!, knownProjectsRef.current.get(agentRuntimeRef.current.activeProjectId), fileId),
    activeFile: () => activeFileId,
    replace: async (expected, next, valid) => {
      if (!valid()) throw new Error("Workspace authorization changed.");
      const before = projectsRef.current.find(p => p.id === expected.id) ?? expected;
      await saveProjectSnapshot(expected);
      if (!valid() || projectsRef.current.find(p => p.id === expected.id) !== before) throw new Error("Workspace changed while saving the checkpoint.");
      const updated = projectsRef.current.map(p => p.id === expected.id ? next : p);
      projectsRef.current = updated;
      setProjects(updated);
      try {
        if (!await flushLocal()) throw new Error("Project save failed. Retry the proposal.");
      } catch (error) {
        const restored = projectsRef.current.map(p => p === next ? before : p);
        projectsRef.current = restored; setProjects(restored);
        throw error;
      }
    },
    checkpoint: () => saveProjectSnapshot(projectsRef.current.find(p => p.id === activeProjectId)! , true, { label: "Agent checkpoint", always: true }),
    checkpoints: async () => (await loadProjectSnapshots(activeProjectId)).map(({ id, createdAt }) => ({ id, createdAt })),
    checkpointProject: async id => (await loadProjectSnapshots(activeProjectId)).find(snapshot => snapshot.id === id)?.project,
    diagnostics: () => problems.map(({ kind, location, message }) => ({ kind, location, message })),
    preview: () => ({
      status: nativeRef.current?.active || previewStopped || runProject?.id !== activeProjectId ? "stopped" : "running",
      projectId: activeProjectId,
      route: runProject?.id === activeProjectId ? previewPath.split(/[?#]/)[0]?.slice(0, 200) : null,
      viewport: iframeRef.current ? { width: iframeRef.current.clientWidth, height: iframeRef.current.clientHeight } : null,
    }),
    inspectPreview: createAgentPreviewInspector(() => !!nativeRef.current?.active,
      () => !previewStopped && runProject?.id === activeProjectId && !!iframeRef.current?.contentWindow, inspectCurrentPreview),
    runPreview: stop => {
      if (nativeRef.current?.active) throw new Error("Native execution requires human authorization.");
      if (stop) setPreviewStopped(true, "agent stopped");
      else { logsRef.current = []; setLogs([]); setRunProject(projectsRef.current.find(p => p.id === activeProjectId)!); setPreviewStopped(false); setRunKey(key => key + 1); }
      return { status: stop ? "stopped" : "running" };
    },
    consoleOutput: () => agentRuntimeRef.current.logs.slice(-100),
    python: async (project, path, test, signal) => {
      if (!pythonAgent.current || agentRuntimeRef.current.activeProjectId !== project.id) throw new Error("Python host unavailable.");
      return pythonAgent.current.run(project, path, test, signal);
    },
    git: (operation, args) => runMcpStudioGit(operation, args, () => projectsRef.current,
      () => agentRuntimeRef.current.activeProjectId, id => knownProjectsRef.current.get(id)),
  };
  const runVibeCodeMode = createVibeCodeMode(mcpHost, activeProject.id, () => agentRuntimeRef.current.activeProjectId === activeProject.id);
  return (
    <div className="cp-ide" data-theme={resolvedThemes.app} data-workspace-mode={visualMode ? "visual" : vibeMode ? "vibe" : playgroundMode ? "simple" : "advanced"}>
      <CodeStudioPythonAgentHost ref={pythonAgent} />
      {(saveState === "error" || storageUnavailable) && <div className="cp-toolbar" role="alert">
        <span>{storageUnavailable ? "Local projects could not be loaded. Saving is paused to protect existing data." : saveError || "Changes could not be saved locally."}</span>
        <button type="button" className="cp-btn" onClick={() => { void exportSourceArchive(); }}>Export current project</button>
        {!storageUnavailable && <button type="button" className="cp-btn" onClick={() => void saveNow()}>Retry save</button>}
      </div>}
      {previewFullscreen && createPortal(
        <section className="runium-expanded-preview" aria-label="Expanded preview">
          <header><strong>Preview</strong>
            <CodeStudioPreviewSize {...{ viewport, setViewport, viewportHeight, setViewportHeight }} />
            <button type="button" className="cp-btn" onClick={triggerRun}>Run preview</button>
            <button type="button" className="cp-btn" autoFocus onClick={() => setPreviewFullscreen(false)}><Minimize2 size={14} /> Return to workspace</button>
          </header>
          <div className="runium-expanded-preview-slot" data-runium-preview-slot style={{ background: previewDark ? "#101010" : "#e5e5e5" }} />
        </section>, document.body
      )}
      <CodeStudioPreviewSurface expanded={previewFullscreen} frameRef={iframeRef} srcDoc={srcDoc} nativeUrl={nativeRuntime.active ? nativeRuntime.preview : undefined} stopped={nativeRuntime.active ? !nativeRuntime.preview : previewStopped} width={viewport} height={viewportHeight} onLoad={() => { executionHistory.current.transition(executionId.current, "running"); refreshExecutions(); }} />
      {pendingShared && (
        <div className="cp-toolbar" style={{ background: "var(--rn-surface-elevated)", borderBottom: "1px solid var(--rn-mode-advanced)" }}>
          <span style={{ fontSize: "12px" }}>Shared project detected ({pendingShared.files.length} files). Review before running untrusted code.</span>
          <div className="cp-toolbar-group">
            <button type="button" onClick={() => { void previewSharedProject(); }} className="cp-btn">Preview read-only</button>
            <button type="button" onClick={() => { setProjects((prev) => [...prev, pendingShared]); setActiveProjectId(pendingShared.id); setActiveFileId(pendingShared.files[0]?.id ?? "html"); setPendingShared(null); }} className="cp-btn cp-btn-primary">
              Save Copy &amp; Run
            </button>
            <button type="button" onClick={() => setPendingShared(null)} className="cp-btn">Dismiss</button>
          </div>
        </div>
      )}

      {tabConflict && <div id="runium-save-conflict" tabIndex={-1} className="cp-toolbar cp-tab-conflict" role="alert">
        <span>{tabConflict.incoming ? `Both tabs changed “${tabConflict.current.name}”. Choose which version to keep.` : `This tab changed “${tabConflict.current.name}”, which the other tab deleted.`}</span>
        <div className="cp-toolbar-group"><button type="button" className="cp-btn" onClick={() => resolveTabConflict(false)}>Keep this tab</button><button type="button" className="cp-btn cp-btn-primary" onClick={() => resolveTabConflict(true)}>{tabConflict.incoming ? "Use other tab" : "Accept deletion"}</button></div>
      </div>}

      {showProjectSettings && <div className="rn-project-settings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setShowProjectSettings(false); }}>
        <section className="rn-project-settings-dialog" role="dialog" aria-modal="true" aria-label="Project Settings">
          <PopupHeader title="Project Settings" closeLabel="Close settings" closeButtonRef={projectSettingsCloseButtonRef} onClose={() => setShowProjectSettings(false)} />
          <div className="rn-project-settings-content">
          {renderWorkbenchPanel({ type: "settings", instanceId: "project-settings-dialog", visible: true, onClose: () => setShowProjectSettings(false) })}
          <details className="rn-project-playground-settings"><summary>Languages, packages and playground settings</summary>
            <CodeStudioPlayground key={activeProject.id} settingsOnly project={activeProject} update={updateProject} resourceStates={resourceStates}
              advancedOnSmallScreens={advancedOnSmallScreens} setAdvancedOnSmallScreens={setAdvancedOnSmallScreens}
              editorPreferences={{ wordWrap, setWordWrap, fontSize, setFontSize, indentSize, setIndentSize, indentStyle, setIndentStyle, editorTheme, setEditorTheme }}
              renderEditor={() => null} preview={null} consolePanel={null} onAddFile={() => undefined} error="" onDismissError={() => undefined} />
          </details>
          </div>
        </section>
      </div>}

      {showStartScreen && <div className="cp-start-screen" role="dialog" aria-modal="true" aria-label="Create a Runium project">
        <section><span className="cp-start-eyebrow">CODE STUDIO</span><h2>Start a project</h2><p>Choose a starter or open a blank workspace. Your projects are saved in this browser.</p>
          <div>{userTemplates.map((template, index) => <button type="button" key={`user-${index}`} onClick={() => openProjectCopy(template)}><FileCode2 size={18} /><strong>{template.name}</strong><small>Personal template</small></button>)}
            {Object.entries(PRESETS).map(([key, preset]) => <button type="button" key={key} onClick={() => createStarterProject(key)}><FileCode2 size={18} /><strong>{preset.label}</strong><small>{preset.description ?? "HTML · CSS · JavaScript"}</small></button>)}
            <button type="button" onClick={() => createStarterProject("vanilla")}><Plus size={18} /><strong>Vanilla HTML project</strong><small>Start with the HTML template linked to style.css and script.js</small></button>
          </div><button type="button" className="cp-btn" onClick={() => setShowGuide(true)}>Getting started</button><button type="button" className="cp-btn" onClick={() => setShowStartScreen(false)}>Continue with sample</button>
        </section>
      </div>}

      {readOnlySharePreview && <div className="cp-readonly-preview" role="dialog" aria-modal="true" aria-label="Read-only shared project preview">
        <section><header><strong>{readOnlySharePreview.name} · Read-only preview</strong><button type="button" className="cp-btn" onClick={() => setReadOnlySharePreview(null)}>Close</button></header><iframe title={`${readOnlySharePreview.name} read-only preview`} sandbox="allow-scripts" srcDoc={readOnlySharePreview.srcDoc} /></section>
      </div>}

      {quickOpen && <div className="cp-quick-open-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setQuickOpen(false); requestAnimationFrame(() => quickOpenReturnFocusRef.current?.focus()); } }}>
        <section className="cp-quick-open" role="dialog" aria-modal="true" aria-label={quickQuery.kind === "commands" ? "Command palette" : "Open file"}>
          <input autoFocus type="search" value={quickOpenQuery} onChange={(event) => { setQuickOpenQuery(event.target.value); setQuickOpenIndex(0); }} onKeyDown={(event) => {
            if (event.key === "Escape") { setQuickOpen(false); requestAnimationFrame(() => quickOpenReturnFocusRef.current?.focus()); }
            else if (event.key === "ArrowDown" && quickOpenItems.length) { event.preventDefault(); setQuickOpenIndex((index) => (index + 1) % quickOpenItems.length); }
            else if (event.key === "ArrowUp" && quickOpenItems.length) { event.preventDefault(); setQuickOpenIndex((index) => (index - 1 + quickOpenItems.length) % quickOpenItems.length); }
            else if (event.key === "Enter" && quickOpenItems[quickOpenIndex] && !("disabled" in quickOpenItems[quickOpenIndex] && quickOpenItems[quickOpenIndex].disabled)) { event.preventDefault(); quickOpenItems[quickOpenIndex].run(); setQuickOpen(false); }
          }} placeholder={quickQuery.kind === "commands" ? "Type a command…" : "File name, @ symbol, # workspace, : line"} aria-label={quickQuery.kind === "commands" ? "Filter commands" : "Filter project files"} />
          <div role="listbox" aria-label={quickOpenMode === "files" ? "Project files" : "Commands"}>
            {symbolLoading && <span role="status">Loading symbols…</span>}
            {!symbolLoading && !quickOpenItems.length && <span role="status">No matches</span>}
            {quickOpenItems.map((item, index) => <button type="button" role="option" disabled={"disabled" in item && Boolean(item.disabled)} aria-selected={index === quickOpenIndex} key={item.id} onMouseEnter={() => setQuickOpenIndex(index)} onClick={() => { item.run(); setQuickOpen(false); }}>
              {quickQuery.kind === "files" ? <FileIcon name={item.label} /> : <Search size={13} />}
              <span>{item.label}</span><small>{item.detail}</small>
            </button>)}
          </div>
        </section>
      </div>}

      <input hidden ref={workspaceImportRef} type="file" accept=".json,application/json" onChange={event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = "";
        if (!file) return;
        void import("../../runtime/workspaceBackup").then(({ readWorkspaceBackup }) => readWorkspaceBackup(file)).then(async copies => {
          if (!await studioConfirm(`Import ${copies.length} projects as new copies?`, "Import projects")) return;
          setProjects(previous => [...previous, ...copies]); setActiveProjectId(copies[0]!.id); setActiveFileId(copies[0]!.files[0]!.id);
          setLectureDemoStatus(`Imported ${copies.length} projects as copies.`);
        }).catch((error: unknown) => setLectureDemoStatus(error instanceof Error ? error.message : "Workspace import failed."));
      }} />
      <CodeStudioProjectControls phoneViewport={phoneViewport} visualAvailable={visualDevEnabled && !phoneViewport} visualMode={visualMode} onVisual={() => { void loadProjectBodies(activeProject.id).then(() => { setVibeMode(false); setVisualVisited(true); setVisualMode(true); }).catch(error => setLectureDemoStatus(String(error))); }} ensureProjectSource={activeProject.files.some(file => file.unloaded) ? () => loadProjectBodies(activeProject.id) : undefined} onGuide={() => setShowGuide(true)} onWorkflows={() => setShowWorkflows("workflows")} saveLabel={saveLabel} onImportWorkspace={() => workspaceImportRef.current?.click()} onBackupWorkspace={() => {
        void (async () => {
          if (!await flushLocal()) throw new Error("Save your changes before backing up.");
          const full = await loadSandboxProjects() ?? [];
          const { createWorkspaceBackup } = await import("../../runtime/workspaceBackup");
          const blob = new Blob([JSON.stringify(createWorkspaceBackup(full))], { type: "application/json" });
          const url = URL.createObjectURL(blob); const link = document.createElement("a");
          link.href = url; link.download = "runium-workspace.json"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        })().catch(error => { void studioAlert(error instanceof Error ? error.message : "Backup failed."); });
      }} {...{ playgroundMode, setPlaygroundMode, vibeMode, setVibeMode, setShowStartScreen, playgroundImportRef, openProjectCopy, setLectureDemoStatus, openWorkbenchPanel, activeProject, projects, setProjects, setActiveProjectId, setActiveFileId, setShowProjectMenu, showProjectMenu, viewport, setViewport, viewportHeight, setViewportHeight, defaultSimple, setDefaultSimple: setDefaultSimpleState, advancedOnSmallScreens, setAdvancedOnSmallScreens, publishDemoRef, showCapabilities, setShowCapabilities, requestFormat, formatStatus, activeFile, saveNow, setShared, shared, triggerRun, loadProjectTemplate, embedView, setEmbedView, embedReadOnly, setEmbedReadOnly, embedSaveWork, setEmbedSaveWork, setShowCompiledSource, saveAsTemplate, updateProject, autoSave, formatOnSave, setFormatOnSave, formatOnPaste, setFormatOnPaste, autoRun, setAutoRun, debounceMs, setDebounceMs, files, setShowHistory, showHistory, snapshots, saveSnapshot, setSaveState, deletedProjects, setDeletedProjects, setRunProject, setPreviewStopped, setRunKey, setCompareSnapshotId, compareSnapshotId, restoreSnapshot, comparisonSnapshot, snapshotDiff }} />
      {showGuide && <StudioBetaGuide close={() => setShowGuide(false)} connections={() => window.dispatchEvent(new Event("runium-open-ai-connections"))} />}
      {powerDialog && <StudioPowerDialogs project={activeProject} file={activeFile} onAskArchitecture={(id, excerpt, revision) => { void askVibe(id, "architecture", "Architecture inspection", excerpt, revision); }} snapshots={snapshots}
        architecture={powerDialog === "architecture"} history={powerDialog === "history"} librariesUrl={browserPathForRoute("/code-studio/typescript-libs.json")}
        closeArchitecture={() => setPowerDialog(null)} closeHistory={() => setPowerDialog(null)}
        currentProject={() => projectsRef.current.find(item => item.id === agentRuntimeRef.current.activeProjectId)}
        update={updateProject} refreshSnapshots={setSnapshots}
        navigate={(id, from) => { openFile(id); setSearchSelection({ fileId: id, from, to: from, id: Date.now() }); }}/>}
      {showWorkflows && <StudioWorkflowsDialog key={activeProject.id} project={activeProject} update={updateProject} native={nativeRuntime} showTasks={showWorkflows === "tasks"} close={() => { setShowWorkflows(null); }} host={workspaceWorkflowHost({
        diagnostics: () => problems.map(({ kind, location, message }) => ({ kind, location, message })),
        preview: () => { triggerRun(); return { started: true }; },
        previewStatus: () => ({ status: previewStopped || runProject?.id !== activeProject.id ? "stopped" : "running" }),
        checkpoint: async () => saveProjectSnapshot(await loadProjectBodies(activeProject.id), true, { label: "Workflow checkpoint", always: true }),
      }, pythonAgent)} />}
      {showCapabilities && <CodeStudioCapabilitiesPanel agent={agent.current} projectId={activeProject.id} onClose={() => setShowCapabilities(false)} onChange={() => setAgentRevision(value => value + 1)} />}
      <StudioSymbolLocations locations={languageLocations} onAskVibe={location => { const file = activeProject.files.find(f => f.id === location.fileId); if (file) { void askVibe(file.id, "symbol", location.name ?? file.name, "Symbol at " + file.name + ":" + location.line + ":" + location.column + "\n" + (file.content.split("\n")[location.line - 1] ?? "")); setLanguageLocations([]); } }} close={() => setLanguageLocations([])} navigate={location => {
        jumpToSymbol({ fileId: location.fileId, from: location.start, to: location.start + location.length }, symbolOrigin.current); setLanguageLocations([]);
      }} />
      {showCompiledSource && <CodeStudioCompiledSource project={activeProject} onClose={() => setShowCompiledSource(false)} />}
      {lectureDemoStatus && <div className="cp-status-toast" role="status"><span>{lectureDemoStatus}</span><button type="button" onClick={() => setLectureDemoStatus("")} aria-label="Dismiss status">×</button></div>}
      <RuniumAiConnections project={activeProject} modelConnection={modelConnection} onAgentStatus={setAgentConnection} host={mcpHost} />
      {(visualMode || visualVisited) && visualDevEnabled && <div style={{ display: visualMode ? "flex" : "none", flex: 1, minWidth: 0, minHeight: 0 }}><Suspense fallback={<RuniumSpinner fullHeight label="Loading Visual Dev…" />}><VisualDevWorkspace key={activeProject.id} project={activeProject} {...visualDevWorkspaceBindings({ projects: projectsRef, setProjects, flush: flushLocal, projectId: activeProject.id })} onAgentSelection={setVisualAgentSelection} onAskVibe={(id, label, excerpt) => askVibe(id, "visual", label, excerpt)} openSource={(id, offset) => { selectFile(id); setSearchSelection({ fileId: id, from: offset, to: offset, id: Date.now() }); setPlaygroundMode(false); }} checkpoint={() => saveSnapshot("Before Visual Dev edit", "Visual source change")} /></Suspense></div>}
      <Suspense fallback={<RuniumSpinner fullHeight label="Loading development view…" />}>{(vibeMode || vibeVisited || floatingOpen) && <div style={{ display: vibeMode ? "flex" : "contents", flex: 1, minWidth: 0, minHeight: 0 }}><CodeStudioVibeWorkspace key={activeProject.id} vibeVisible={vibeMode}
        floating={createFloatingBindings({ open: floatingOpen && floatingEnabled, view: visualMode ? "Visual Dev" : playgroundMode ? "Simple Dev" : "Pro Dev", visualMode, activeFileId, projectId: activeProject.id, projects: projectsRef, activeProjectId: () => agentRuntimeRef.current.activeProjectId, source: agentSourceSelection, visual: visualAgentSelection, close: closeFloating, openVibe: () => { setFloatingOpen(false); setVibeMode(true); }, onState: setFloatingState, notice: setLectureDemoStatus })}
        connection={modelConnection} agentStatus={agentConnection} runCodeMode={runVibeCodeMode} onConnections={kind => window.dispatchEvent(new CustomEvent("runium-open-ai-connections", { detail: kind }))} project={activeProject} update={updateProject} renderEditor={renderEditor} activeFileId={activeFileId} onSelectFile={selectFile} saveCheckpoint={() => saveSnapshot("Before Vibe Code changes", "Recovery point before accepting a Vibe Code proposal.")} preview={renderWorkbenchPanel({ type: "preview", instanceId: "vibe-preview", visible: true, onClose: () => undefined })} explorer={renderWorkbenchPanel({ type: "explorer", instanceId: "vibe-explorer", visible: true, onClose: () => undefined })} diagnostics={problems.map(problem => ({ kind: problem.kind, location: problem.location, message: problem.message }))} previewStopped={previewStopped} previewError={previewError} onStatusChange={vibeMode ? setVibeStatus : undefined} /></div>}
      {!vibeMode && floatingEnabled && !floatingOpen && <FloatingAgentLauncher buttonRef={floatingLauncher} state={floatingState} onOpen={() => { setVibeVisited(true); setFloatingOpen(true); }}/>}
      {!vibeMode && !visualMode && (playgroundMode ? <CodeStudioPlayground key={activeProject.id} renderFileView={simpleActions => renderWorkbenchPanel({ type: "explorer", instanceId: "simple-explorer", visible: true, onClose: () => undefined, simpleActions })} advancedOnSmallScreens={advancedOnSmallScreens} setAdvancedOnSmallScreens={setAdvancedOnSmallScreens} resourceStates={resourceStates} project={activeProject} update={updateProject} renderEditor={renderEditor}
        editorPreferences={{ wordWrap, setWordWrap, fontSize, setFontSize, indentSize, setIndentSize, indentStyle, setIndentStyle, editorTheme, setEditorTheme }}
        activeFileId={activeFileId} onSelectFile={selectFile}
        error={previewError} onDismissError={() => setPreviewError("")}
        preview={renderWorkbenchPanel({ type: "preview", instanceId: "playground-preview", visible: true, onClose: () => undefined })}
        consolePanel={renderWorkbenchPanel({ type: "debug-console", instanceId: "playground-console", visible: true, onClose: () => undefined })}
        onAddFile={lang => { const base = { html: "index.html", css: "styles.css", js: "script.js" }[lang];
          updateProject(p => ({ ...p, files: [...p.files, { id: crypto.randomUUID(), name: p.files.some(f => f.name === base) ? `new-${base}` : base, lang, content: "" }] })); }} /> : <Suspense fallback={<RuniumSpinner fullHeight label="Loading workspace…" />}><DockableWorkbench
        key={activeProject.id}
        id="code-studio"
        projectId={activeProject.id}
        openPanelRequest={workbenchPanelRequest}
        layoutStorageKey={`lycium.code-studio.workbench.v2:${activeProject.id}`}
        layoutVersion={5}
        definitions={CODE_STUDIO_PANEL_DEFINITIONS}
        presets={CODE_STUDIO_WORKBENCH_PRESETS}
        defaultPresetId={DEFAULT_CODE_STUDIO_WORKBENCH_PRESET}
        popoutUrl={browserPathForRoute("/popout.html")}
        renderPanel={renderWorkbenchPanel}
        onActivePanelChange={handleActiveWorkbenchPanelChange}
        activityItems={CODE_STUDIO_ACTIVITY_ITEMS}
        toolbarActions={<ProDevCommands onWorkflows={() => setShowWorkflows("workflows")} onQuickOpen={openQuickOpen} />}
      /></Suspense>)}</Suspense>
      {!visualMode && <footer className={vibeMode ? "cp-statusbar cp-statusbar-vibe" : "cp-statusbar"}>
        <span>Local project{formatStatus ? ` · ${formatStatus}` : ""}{errorCount > 0 ? ` · ${errorCount} error(s)` : ""}</span>
        {previewStorageStatus?.projectId === activeProject.id && <span role="status">
          {previewStorageStatus.failed ? "Preview data could not be saved" : `Preview data saved · update ${previewStorageStatus.updates}`}
        </span>}
        {undoProject && <button type="button" className="cp-undo-action" onClick={undoLastDelete}>Undo file change</button>}
        <span>{vibeMode ? vibeStatus : "Ln " + cursor.ln + ", Col " + cursor.col + " · Spaces: 2 · UTF-8 · " + activeFile.lang.toUpperCase()}</span>
      </footer>}
    </div>
  );
}
