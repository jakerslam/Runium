import { registry, type ConnectionMode } from "../../mcp/registry.mjs";
import { invokeCoordinationTool, type CoordinationPermission, type CoordinationToolName } from "./coordination/mcpTools";
import { GitHubCoordinationProvider, LocalCoordinationProvider } from "./coordination/providers";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { isProtectedVibePath, safeContextFile } from "../components/Utilities/codeStudioVibePresentation";
import { projectPath, writeProjectText, createProjectDirectory, transferProjectPath, removeProjectPath } from "./codeStudioFilesystem";
import { replaceUniqueText } from "./codeStudioTextReplacement";
import { studioProjectRevisionId, studioProjectRevisionPayload, studioSha256Hex } from "./codeStudioRevision";
import { buildStudioProject } from "./codeStudioBuild";
import { discoverStudioTests, studioTestConventions } from "./codeStudioTestDiscovery";
import { runStudioTests } from "../components/Utilities/codeStudioTests";
import { findCodeStudioDefinition, queryCodeStudioLanguage } from "../components/Utilities/codeStudioTypecheckClient";
import { studioArchive, studioArchiveBase64 } from "./codeStudioExport";
import { StudioWorkflows, readWorkflows } from "./studioWorkflows";
import { inspectStudioRuntimeEnvironment } from "./codeStudioRuntimeEnvironment";
import { discoverDevelopmentTasks, planDevelopmentTask } from "./studioDevelopmentTasks";
import type { ArchitectureInspection } from "./studioArchitecture";
import { McpAgentCollaboration } from "./mcpAgentCollaboration";

type Change = { path: string; content: string; before?: string };
type FileOperation = { kind: "move" | "delete"; path: string; destination?: string };
type GitChange = { operation: "stage" | "unstage" | "commit"; paths: string[]; message?: string; name?: string; email?: string; status: string; gitRevision: number };
type Proposal = { revision: string; changes: Change[]; approved: boolean; restoreId?: string; operation?: FileOperation; gitChange?: GitChange };
export type McpWorkspaceHost = {
  project(): SandboxProject | undefined;
  ensureProject?(): Promise<SandboxProject>;
  readFile?(fileId: string): Promise<string>;
  activeFile(): string | undefined;
  replace(expected: SandboxProject, next: SandboxProject, valid: () => boolean): Promise<void>;
  checkpoint(): Promise<unknown>;
  checkpoints(): Promise<{ id: string; createdAt: number }[]>;
  checkpointProject(id: string): Promise<SandboxProject | undefined>;
  diagnostics(): Promise<unknown> | unknown;
  preview(): unknown;
  inspectPreview(selector?: string): Promise<unknown>;
  runPreview(stop: boolean): unknown;
  consoleOutput(): unknown;
  python(project: SandboxProject, path: string, test: boolean, signal: AbortSignal): Promise<unknown>;
  git(operation: "gitStatus" | "gitHistory" | "gitDiff" | "gitStage" | "gitUnstage" | "gitCommit", args: Record<string, unknown>): Promise<unknown>;
  architecture?(files: SandboxProject["files"], path: string): Promise<ArchitectureInspection>;
};

const credentialPattern = /(?:-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----|\bsk-(?:proj-)?[A-Za-z0-9_-]{16,}|\bAIza[A-Za-z0-9_-]{30,}|\bgh[pousr]_[A-Za-z0-9_]{20,}|\b[a-f0-9]{32}\.[A-Za-z0-9]{20,}|\bBearer\s+[A-Za-z0-9._~+/-]{12,})/gi;
function redact(value: unknown): unknown {
  if (typeof value === "string") return value.replace(credentialPattern, "[REDACTED]").slice(0, 100000);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, /^(?:authorization|api[_-]?key|password|token|secret)$/i.test(key) ? "[REDACTED]" : redact(item)]));
  return value;
}
function containsCredential(text: string) { credentialPattern.lastIndex = 0; return credentialPattern.test(text); }

function safePath(path: string) {
  if (!path || path !== path.trim() || path.startsWith("/") || path.includes("\\") || path.split("/").some(part => !part || part === "." || part === ".." || part.startsWith(".")) || isProtectedVibePath(path) || projectPath(path).slice(1) !== path) throw new Error("Protected or invalid project path.");
  return path;
}

export class RuniumMcpWorkspace {
  private collaboration: McpAgentCollaboration;
  syncCollaboration(token?: string) { return this.collaboration.sync(token); }
  private codeModeRuns: { time: number; code: string; calls: string[]; status: string }[] = [];
  codeModeHistory() { return structuredClone(this.codeModeRuns); }
  private codeModeEnabled = false;
  private codeModeAbort = new AbortController();
  setCodeModeEnabled(enabled: boolean) {
    this.codeModeAbort.abort();
    this.codeModeAbort = new AbortController();
    this.codeModeEnabled = enabled;
  }
  isCodeModeEnabled() { return this.codeModeEnabled; }
  private proposals = new Map<string, Proposal>();
  private lastBuild: unknown = null;
  private workflows: StudioWorkflows;
  private operations = new Map<string, AbortController>();
  close() { this.collaboration.close(); this.setCodeModeEnabled(false); this.workflows.close(); for (const controller of this.operations.values()) controller.abort(); this.operations.clear(); this.proposals.clear(); this.codeModeRuns = []; }
  constructor(private host: McpWorkspaceHost, readonly projectId: string, readonly mode: ConnectionMode, private valid: () => boolean, private onCodeModeCall?: (name: string, outcome: string) => void) {
    this.collaboration = new McpAgentCollaboration(projectId);
    this.workflows = new StudioWorkflows({
      diagnostics: () => this.host.diagnostics(),
      preview: stop => { this.current(); return this.host.runPreview(stop); },
      previewStatus: () => { this.current(); return this.host.preview(); },
      python: (...args) => { this.current(); return this.host.python(...args); },
      checkpoint: () => { this.current(); return this.host.checkpoint(); },
    });
  }
  approve(id: string) { const p = this.proposals.get(id); if (p) p.approved = true; }
  pending() { return [...this.proposals].map(([id, p]) => ({ id, changes: p.changes, paths: p.gitChange ? [p.gitChange.operation + ": " + p.gitChange.paths.join(", ") + (p.gitChange.message ? " · " + p.gitChange.message + " · " + p.gitChange.name + " <" + p.gitChange.email + ">" : "")] : p.restoreId ? ["Restore checkpoint " + p.restoreId] : p.operation ? [p.operation.kind + " " + p.operation.path + (p.operation.destination ? " → " + p.operation.destination : "")] : p.changes.map(c => c.path), approved: p.approved })); }
  private current() {
    const project = this.host.project();
    if (!this.valid() || !project || project.id !== this.projectId) throw new Error("Paired workspace is unavailable.");
    return project;
  }
  private applyFileOperation(project: SandboxProject, operation: FileOperation) {
    return operation.kind === "delete" ? removeProjectPath(project, operation.path)
      : transferProjectPath(project, operation.path, operation.destination!, "move");
  }
  async invoke(name: string, input: unknown, requestId = crypto.randomUUID()): Promise<unknown> {
    const endTracking = await this.collaboration.trackTool();
    try {
      const result = await this.invokeTool(name, input, requestId);
      if (Object.hasOwn(registry, name)) await this.collaboration.recordObserved(name, "completed");
      return result;
    } catch (error) {
      if (Object.hasOwn(registry, name)) await this.collaboration.recordObserved(name, "failed");
      throw error;
    } finally { endTracking(); }
  }
  /** Export a bounded, selected source snapshot without hydrating unrelated project bodies. */
  private async exportFiles(visible: SandboxProject, paths: string[]) {
    if (new Set(paths).size !== paths.length) throw new Error("Duplicate export paths.");
    const before = studioProjectRevisionPayload(visible);
    const sourceScope = visible.sourceScope && structuredClone(visible.sourceScope);
    const checkCurrent = () => {
      if (studioProjectRevisionPayload(this.current()) !== before) throw new Error("Workspace changed while exporting source. Retry the request.");
    };
    const selected = paths.map(path => {
      const name = safePath(path);
      const file = visible.files.find(f => f.name === name);
      if (!file) throw new Error("Safe source file not found.");
      return { ...file };
    });
    // Legacy hosts without targeted reads keep the existing detached-snapshot fallback.
    let full: SandboxProject | undefined;
    if (selected.some(file => file.unloaded) && !this.host.readFile) {
      if (!this.host.ensureProject) throw new Error("Project source is not loaded.");
      full = await this.host.ensureProject();
      checkCurrent();
      if (full.id !== this.projectId || full.files.some(file => file.unloaded)) throw new Error("Project source is not loaded.");
    }
    const encoder = new TextEncoder();
    let total = 0;
    const manifest: { path: string; bytes: number; sha256: string }[] = [];
    const loaded: SandboxProject["files"] = [];
    for (const { unloaded, ...file } of selected) {
      checkCurrent();
      if (unloaded) {
        const content = this.host.readFile ? await this.host.readFile(file.id) : full?.files.find(item => item.id === file.id && item.name === file.name)?.content;
        checkCurrent();
        if (content === undefined) throw new Error("Project file is not loaded.");
        file.content = content;
      }
      if (!safeContextFile(file) || containsCredential(file.content)) throw new Error("Safe source file not found.");
      const bytes = encoder.encode(file.content);
      total += bytes.length;
      if (total > 128 * 1024) throw new Error("Export exceeds the 128 KiB limit.");
      manifest.push({ path: file.name, bytes: bytes.length, sha256: await studioSha256Hex(bytes) });
      loaded.push(file);
    }
    const archive = studioArchive(loaded);
    const archiveSha256 = await studioSha256Hex(archive);
    checkCurrent();
    return { format: "zip", paths, files: manifest, archiveSha256, archiveBase64: studioArchiveBase64(archive), ...(sourceScope ? { sourceScope } : {}) };
  }
  private async invokeTool(name: string, input: unknown, requestId: string): Promise<unknown> {
    const tool = Object.hasOwn(registry, name) ? registry[name] : undefined;
    if (!tool || !tool.modes.includes(this.mode)) throw new Error("Permission denied.");
    const parsedInput = tool.schema.parse(input);
    if ((tool as { collaboration?: boolean }).collaboration) {
      this.current();
      return this.collaboration.invoke(name, parsedInput as Record<string, unknown>);
    }
    if (name === "run_code_mode") {
      if (!this.codeModeEnabled) throw new Error("Experimental Code Mode is disabled in Runium.");
      // Individual reads materialize isolated snapshots without changing editor state.
      const project = this.current();
      const signal = this.codeModeAbort.signal;
      const binding = {
        mode: "read" as const, projectId: this.projectId,
        current: () => {
          try { return this.codeModeEnabled && !signal.aborted && this.current() === project; } catch { return false; }
        },
        invoke: (toolName: import("./codeMode").CodeModeTool, args: unknown) => this.invokeTool(toolName, args, crypto.randomUUID()),
      };
      const { describeCodeMode, runCodeMode } = await import("./codeMode");
      const { code } = parsedInput as { code?: string };
      if (code === undefined) return { description: await describeCodeMode(binding, signal) };
      const record = { time: Date.now(), code: code.slice(0, 8000), calls: [] as string[], status: "running" };
      this.codeModeRuns = [record, ...this.codeModeRuns].slice(0, 10);
      try {
        const result = await runCodeMode(binding, code, signal, (name, outcome) => {
          if (record.calls.length < 32) record.calls.push(name + ": " + outcome);
          this.onCodeModeCall?.(name, outcome);
        });
        record.status = result && typeof result === "object" && "error" in result && result.error ? "failed" : "completed";
        return result;
      } catch (error) {
        record.status = signal.aborted ? "cancelled" : "failed";
        throw error;
      }
    }
    if ((tool as { githubSnapshot?: boolean }).githubSnapshot) {
      const { repository } = parsedInput as { repository: string };
      const provider = new GitHubCoordinationProvider(repository, "");
      const snapshot = await provider.loadSnapshot();
      return {
        repository: snapshot.repository,
        fetchedAt: snapshot.fetchedAt,
        authoritative: snapshot.authoritative,
        notice: snapshot.notice,
        error: snapshot.error,
        taskCount: snapshot.tasks.length,
        mergeCandidateCount: snapshot.mergeCandidates.length,
        overlapCount: snapshot.overlaps.filter(o => o.kind !== "hotspot").length,
        tasks: snapshot.tasks.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status,
          pullRequestNumber: t.pullRequestNumber,
          blockerCount: t.blockers.filter(b => !b.resolved).length,
        })),
      };
    }
    const coordinationName = (tool as { coordinationTool?: CoordinationToolName }).coordinationTool;
    if (coordinationName) {
      const permissions = new Set(
        (tool as { permissions?: CoordinationPermission[] }).permissions ?? ["read"],
      ) as Set<CoordinationPermission>;
      return invokeCoordinationTool(coordinationName, parsedInput, {
        provider: new LocalCoordinationProvider(this.projectId),
        permissions,
      });
    }
    const args = parsedInput as Record<string, any>;
    const visible = this.current();
    if (name === "export_files") return this.exportFiles(visible, args.paths as string[]);
    if (["list_visual_pages", "inspect_visual_elements", "inspect_visual_element"].includes(name)) {
      const baseline = studioProjectRevisionPayload(visible);
      const visual = await import("./visualDev/agent");
      const load = async (path: string) => {
        safePath(path);
        const file = visible.files.find(f => f.name === path && /\.html?$/i.test(f.name));
        if (!file) throw new Error("Safe HTML document not found.");
        const content = file.unloaded ? await this.host.readFile?.(file.id) : file.content;
        if (content === undefined || !safeContextFile({ ...file, content }) || containsCredential(content)) throw new Error("Safe HTML document not found.");
        const { unloaded: _unloaded, ...loaded } = file;
        return { ...loaded, content };
      };
      let result: unknown;
      if (name === "list_visual_pages") {
        const candidates = visible.files.filter(f => /\.html?$/i.test(f.name) && (() => { try { safePath(f.name); return true; } catch { return false; } })());
        const documents = [];
        let bytes = 0;
        let truncated = candidates.length > 100;
        for (const file of candidates.slice(0, 100)) {
          try {
            const loaded = await load(file.name);
            if (bytes + loaded.content.length > 2_000_000) { truncated = true; break; }
            bytes += loaded.content.length;
            documents.push(loaded);
          } catch { /* Protected or unavailable documents are omitted. */ }
        }
        result = { pages: visual.discoverVisualPages(documents, visible.previewDocument ?? visible.entryFile),
          limited: truncated, routing: "linked HTML documents only; framework routes are not inferred" };
      } else {
        const file = await load(args.page);
        if (!/<(?:!doctype\s+html|html\b|body\b)/i.test(file.content)) throw new Error("Choose an HTML document.");
        const { revision: fileRevision, map } = await visual.inspectVisualSource(visible.id, file);
        if (args.fileRevision && args.fileRevision !== fileRevision) throw new Error("File revision changed. Inspect the page again.");
        if (name === "inspect_visual_element") {
          const ref = map.refs.get(args.elementId);
          if (!ref) throw new Error("Element not found at this revision.");
          result = { page: file.name, fileRevision, ...visual.visualSourceProperties(ref, file.content) };
        } else {
          if (args.parentId && !map.refs.has(args.parentId)) throw new Error("Parent element not found.");
          const descendants = (ref: import("./visualDev/html").VisualRef) => {
            if (!args.parentId) return true;
            let parent = ref.parent;
            while (parent) { if (parent === args.parentId) return true; parent = map.refs.get(parent)?.parent; }
            return false;
          };
          const matches = [...map.refs.values()].filter(descendants).map(ref => visual.visualSourceSummary(ref, file.content))
            .filter(item => (!args.role || item.role === args.role) && (!args.query || (item.label + " " + item.tag).toLowerCase().includes(args.query.toLowerCase())));
          result = { page: file.name, fileRevision, elements: matches.slice(args.offset, args.offset + args.limit), total: matches.length,
            nextOffset: args.offset + args.limit < matches.length ? args.offset + args.limit : null };
        }
      }
      if (studioProjectRevisionPayload(this.current()) !== baseline) throw new Error("Workspace changed during inspection. Retry.");
      return result;
    }
    if (name === "read_file" && (args.startLine !== undefined || args.endLine !== undefined)) {
      const path = safePath(args.path);
      const file = visible.files.find(item => item.name === path);
      if (!file) throw new Error("Safe source file not found.");
      const start = args.startLine ?? 1, end = args.endLine ?? start + 99;
      if (end < start || end - start >= 200) throw new Error("Select between 1 and 200 lines.");
      const before = studioProjectRevisionPayload(visible);
      const content = file.unloaded
        ? await (this.host.readFile?.(file.id) ?? Promise.reject(new Error("Project file is not loaded.")))
        : file.content;
      const loaded = { ...file, content };
      if (!safeContextFile(loaded) || containsCredential(content)) throw new Error("Safe source file not found.");
      const contentId = await studioSha256Hex(new TextEncoder().encode(content));
      if (studioProjectRevisionPayload(this.current()) !== before) throw new Error("Workspace changed while reading source. Retry the request.");
      const lines = content.split("\n");
      if (start > lines.length) throw new Error("Start line is beyond the end of the file.");
      const excerpt = lines.slice(start - 1, end).join("\n");
      return { path, content: excerpt.slice(0, 20000), contentId, startLine: start,
        endLine: Math.min(end, lines.length), totalLines: lines.length, truncated: excerpt.length > 20000 };
    }
    const partial = visible.files.some(file => file.unloaded);
    const visiblePayload = partial || ["rename_file", "move_file", "delete_file", "propose_visual_edits", "propose_text_replacements", "propose_file_changes", "apply_file_changes", "restore_checkpoint", "propose_git_change", "apply_git_change"].includes(name)
      ? studioProjectRevisionPayload(visible) : undefined;
    let project = visible;
    if (partial) {
      if (!this.host.ensureProject) throw new Error("Project source is not loaded.");
      project = await this.host.ensureProject();
      if (studioProjectRevisionPayload(this.current()) !== visiblePayload || project.id !== this.projectId)
        throw new Error("Workspace changed while loading source. Retry the request.");
      if (project.files.some(file => file.unloaded)) throw new Error("Project source is not loaded.");
    }
    const files = project.files.filter(file => {
      try { safePath(file.name); return safeContextFile(file) && !containsCredential(file.content); } catch { return false; }
    });
    if (["list_workflows", "get_workflow", "run_workflow", "list_development_tasks", "run_development_task"].includes(name) &&
      project.files.some(f => f.name === "runium.workflows.json" && !files.includes(f))) throw new Error("Workflow configuration is protected.");
    if (["list_development_tasks", "run_development_task"].includes(name) &&
      project.files.some(f => f.name === "runium.tasks.json" && !files.includes(f))) throw new Error("Task configuration is protected.");
    const revision = () => studioProjectRevisionId(project);
    const unchanged = () => studioProjectRevisionPayload(this.current()) === visiblePayload;
    const execute = async <T>(task: (signal: AbortSignal) => Promise<T>) => {
      if (this.operations.size >= 4) throw new Error("Too many active executions.");
      const controller = new AbortController();
      this.operations.set(requestId, controller);
      try { return await task(AbortSignal.any([controller.signal, AbortSignal.timeout(120000)])); }
      finally { this.operations.delete(requestId); }
    };
    switch (name) {
      case "list_development_tasks": return { tasks: discoverDevelopmentTasks({ ...project, files }) };
      case "run_development_task": {
        const tasks = discoverDevelopmentTasks({ ...project, files });
        const plan = planDevelopmentTask(tasks, args.id);
        const task = plan.at(-1)!;
        const steps = plan.flatMap(item => item.workflow?.steps ?? []);
        if (!steps.length || steps.length > 100 || task.runtime !== "browser") throw new Error("Task is unavailable in the browser.");
        return this.workflows.startDefinition({ ...project, files }, task.label, { steps, stopOnFailure: true });
      }
      case "inspect_source_architecture": {
        const path = safePath(args.path);
        if (!files.some(file => file.name === path) || !this.host.architecture) throw new Error("Source inspection unavailable.");
        const result = await this.host.architecture(files, path);
        return { projectId: project.id, revision: await revision(), ...result };
      }
      case "get_workspace_info": case "get_workspace_status":
        return { id: project.id, name: project.name, revision: await revision(), mode: this.mode,
          ...(project.sourceScope ? { sourceScope: project.sourceScope } : {}),
          operations: [...this.operations.keys()] };
      case "cancel_execution": {
        const controller = this.operations.get(args.id);
        if (!controller) throw new Error("Active execution not found.");
        controller.abort(); return { cancelled: args.id };
      }
      case "get_project_structure": case "list_files":
        return { files: files.map(f => f.name) };
      case "get_active_file": return { path: files.find(f => f.id === this.host.activeFile())?.name ?? null };
      case "get_runtime_capabilities": return {
        ...inspectStudioRuntimeEnvironment(), runtime: "browser", mode: this.mode,
        testConventions: studioTestConventions,
        packageImports: "Declared browser-compatible npm packages use the browser resolver. Node APIs and arbitrary build scripts are unavailable.",
        previewInspection: this.mode === "development",
        approval: this.mode === "review" ? "File changes require explicit user approval." : "Permissions are limited to the paired mode.",
        allowedTools: Object.entries(registry).filter(([, tool]) => tool.modes.includes(this.mode)).map(([name]) => name),
      };
      case "read_file": {
        const file = files.find(f => f.name === safePath(args.path));
        if (!file) throw new Error("Safe source file not found.");
        return { path: file.name, content: file.content, revision: await revision() };
      }
      case "query_symbol": {
        const file = files.find(f => f.name === safePath(args.path) && /\.[cm]?[jt]sx?$/i.test(f.name));
        if (!file || args.offset > file.content.length) throw new Error("Safe TypeScript source position not found.");
        const sources = files.filter(f => /\.[cm]?[jt]sx?$|\.json$/i.test(f.name));
        if (sources.length > 500 || sources.reduce((n, f) => n + f.content.length, 0) > 4_000_000) throw new Error("Language query exceeds project limits.");
        const libraries = new URL(import.meta.env.BASE_URL + "code-studio/typescript-libs.json", window.location.origin).href;
        const result = args.kind === "definition"
          ? await execute(() => findCodeStudioDefinition(sources, file.name, args.offset, libraries))
          : await execute(() => queryCodeStudioLanguage(sources, file.name, args.offset, args.kind, libraries));
        return redact(result);
      }
      case "search_files": return { matches: files.flatMap(f => f.content.split("\n").flatMap((line, i) => line.includes(args.query) ? [{ path: f.name, line: i + 1 }] : [])).slice(0, 500) };
      case "create_file": {
        const path = safePath(args.path);
        if (project.files.some(f => f.name === path)) throw new Error("File already exists.");
        return this.invokeTool("propose_file_changes", { revision: args.revision, changes: [{ path, content: args.content }] }, requestId);
      }
      case "rename_file": case "move_file": case "delete_file": {
        const path = safePath(args.path);
        if (!files.some(f => f.name === path)) throw new Error("Safe source file not found.");
        const destination = name === "delete_file" ? undefined : safePath(args.destination);
        if (name === "rename_file" && path.split("/").slice(0, -1).join("/") !== destination!.split("/").slice(0, -1).join("/")) throw new Error("Use move_file to change directories.");
        if (args.revision !== await revision() || !unchanged()) throw new Error("Revision conflict.");
        const operation: FileOperation = { kind: name === "delete_file" ? "delete" : "move", path, destination };
        const next = this.applyFileOperation(project, operation);
        const changes = project.files.flatMap(file => {
          const after = next.files.find(f => f.id === file.id);
          if (after?.name === file.name && after.content === file.content) return [];
          if (!files.includes(file) || (after && !safeContextFile(after))) throw new Error("Operation would modify protected content.");
          return [{ path: after?.name ?? file.name, before: file.content, content: after?.content ?? "" }];
        });
        if (this.proposals.size >= 20 || changes.length > 50) throw new Error("Too many pending changes.");
        const id = crypto.randomUUID();
        this.proposals.set(id, { revision: args.revision, changes, approved: false, operation });
        return { proposalId: id, approvalRequired: true, operation, changes: changes.map(c => c.path) };
      }
      case "propose_visual_edits": {
        if (args.revision !== await revision() || !unchanged()) throw new Error("Revision conflict. Inspect the workspace again.");
        const file = files.find(f => f.name === safePath(args.page) && /\.html?$/i.test(f.name));
        if (!file || !/<(?:!doctype\s+html|html\b|body\b)/i.test(file.content)) throw new Error("Safe HTML document not found.");
        const visual = await import("./visualDev/agent");
        const { planVisualEdit, applyVisualEdits } = await import("./visualDev/operations");
        if (await visual.visualFileRevision(file.content) !== args.fileRevision) throw new Error("File revision changed. Inspect the page again.");
        const { map } = await visual.inspectVisualSource(project.id, file);
        const projectRevision = await revision();
        const edits = [];
        const structural = args.edits.some((request: { kind: string }) => !["text", "style"].includes(request.kind));
        if (structural && args.edits.length !== 1) throw new Error("Structural edits must be proposed individually.");
        for (const request of args.edits as Array<{ kind: string; elementId: string; value?: string; property?: string; direction?: "up" | "down"; tag?: "p" | "h2" | "section" | "button"; text?: string }>) {
          const ref = map.refs.get(request.elementId);
          if (!ref) throw new Error("Element not found at this file revision.");
          const operation: import("./visualDev/operations").VisualRequest = request.kind === "text" ? { kind: "text", value: request.value! }
            : request.kind === "style" ? { kind: "inline", property: request.property!, value: request.value! }
            : request.kind === "move" ? { kind: "move", direction: request.direction! }
            : request.kind === "insert" ? { kind: "insert", tag: request.tag!, text: request.text! }
            : request.kind === "duplicate" ? { kind: "duplicate" } : { kind: "delete" };
          const plan = await planVisualEdit(project, { ...ref, revision: projectRevision }, operation);
          edits.push(...plan.edits);
        }
        const next = applyVisualEdits(project, edits);
        const content = next.files.find(f => f.id === file.id)!.content;
        if (!safeContextFile({ ...file, content }) || containsCredential(content)) throw new Error("Protected file or content.");
        if (!unchanged()) throw new Error("Workspace changed while planning. Inspect again.");
        const impact = { page: file.name, elements: [...new Set(args.edits.map((e: { elementId: string }) => e.elementId))],
          files: [file.name], operations: edits.length, verification: "source validated; inspect the running preview after applying" };
        if (args.dryRun) return { revision: projectRevision, impact, dryRun: true };
        if (this.proposals.size >= 20) throw new Error("Too many pending changes.");
        const id = crypto.randomUUID();
        this.proposals.set(id, { revision: projectRevision, changes: [{ path: file.name, before: file.content, content }], approved: !structural && this.mode !== "review" });
        return { proposalId: id, approvalRequired: structural || this.mode === "review", impact };
      }
      case "propose_text_replacements": {
        if (args.revision !== await revision() || !unchanged()) throw new Error("Revision conflict. Read the latest workspace.");
        const pending = new Map<string, string>();
        for (const replacement of args.replacements as { path: string; oldText: string; newText: string }[]) {
          const path = safePath(replacement.path);
          const file = files.find(f => f.name === path);
          if (!file) throw new Error("Safe source file not found.");
          if (replacement.oldText === replacement.newText) throw new Error("Replacement must change the text.");
          const content = replaceUniqueText(pending.get(path) ?? file.content, replacement.oldText, replacement.newText);
          if (!safeContextFile({ ...file, content }) || containsCredential(content)) throw new Error("Protected file or content.");
          pending.set(path, content);
        }
        const changes = [...pending].map(([path, content]) => ({ path, content }));
        return this.invokeTool("propose_file_changes", { revision: args.revision, changes }, requestId);
      }
      case "propose_file_changes": {
        if (args.revision !== await revision() || !unchanged()) throw new Error("Revision conflict. Read the latest workspace.");
        const changes: Change[] = args.changes;
        if (new Set(changes.map(c => safePath(c.path))).size !== changes.length) throw new Error("Duplicate paths.");
        for (const change of changes) {
          const existing = project.files.find(f => f.name === change.path);
          if ((existing && !files.includes(existing)) || (!safeContextFile({ id: "", name: change.path, lang: "js", content: change.content }) || containsCredential(change.content))) throw new Error("Protected file or content.");
        }
        if (this.proposals.size >= 20) throw new Error("Too many pending proposals.");
        const id = crypto.randomUUID();
        this.proposals.set(id, { revision: args.revision, changes: changes.map(c => ({ ...c, before: project.files.find(f => f.name === c.path)?.content ?? "" })), approved: this.mode !== "review" });
        return { proposalId: id, approvalRequired: this.mode === "review", changes: changes.map(c => c.path) };
      }
      case "apply_file_changes": {
        const proposal = this.proposals.get(args.proposalId);
        if (!proposal || !proposal.approved) throw new Error("Proposal missing or awaiting user approval.");
        if (proposal.revision !== await revision() || !unchanged()) throw new Error("Revision conflict. Prepare a new proposal.");
        let next = project;
        if (proposal.restoreId) {
          const snapshot = await this.host.checkpointProject(proposal.restoreId);
          if (!snapshot || !unchanged()) throw new Error("Checkpoint unavailable or workspace changed.");
          next = { ...snapshot, id: project.id, name: project.name };
        } else if (proposal.operation) next = this.applyFileOperation(project, proposal.operation);
        else for (const change of proposal.changes) {
          const parent = change.path.split("/").slice(0, -1).join("/");
          if (parent) next = createProjectDirectory(next, parent, true);
          next = writeProjectText(next, change.path, change.content);
        }
        await this.host.replace(project, next, () => this.valid() && unchanged());
        this.proposals.delete(args.proposalId);
        return { applied: proposal.changes.map(c => c.path), revision: await studioProjectRevisionId(next) };
      }
      case "list_workflows": return { names: Object.keys(readWorkflows({ ...project, files }).workflows) };
      case "get_workflow": {
        const workflows = readWorkflows({ ...project, files }).workflows;
        if (!Object.hasOwn(workflows, args.name)) throw new Error("Workflow not found.");
        return workflows[args.name];
      }
      case "run_workflow": return this.workflows.start({ ...project, files }, args.name);
      case "get_workflow_status": return redact(this.workflows.status(args.id));
      case "cancel_workflow": this.workflows.cancel(args.id); return { cancelled: args.id };
      case "get_build_output": case "get_build_status": return this.lastBuild ?? { status: "not_started" };
      case "build_project": {
        const result = await execute(signal => buildStudioProject({ ...project, files }, undefined, signal));
        this.lastBuild = redact({ status: result.status, durationMs: result.durationMs, diagnostics: result.structuredDiagnostics });
        return this.lastBuild;
      }
      case "discover_tests": return discoverStudioTests({ ...project, files });
      case "run_tests": {
        const path = safePath(args.path);
        if (!discoverStudioTests({ ...project, files }).some(t => t.path === path))
          throw new Error("No supported test file at this path. Use discover_tests and name files *.test.ts or *.spec.js.");
        const results = await execute(signal => runStudioTests({ ...project, files }, path, AbortSignal.any([signal, AbortSignal.timeout(20000)])));
        if (!results.length) throw new Error("No tests ran. Register tests with test(name, callback) or it(name, callback).");
        return redact(results);
      }
      case "get_diagnostics": return redact(await this.host.diagnostics());
      case "get_preview_status": return redact(this.host.preview());
      case "inspect_preview": return redact(await this.host.inspectPreview(args.selector));
      case "run_preview": return this.host.runPreview(false);
      case "stop_preview": return this.host.runPreview(true);
      case "get_console_output": return redact(this.host.consoleOutput());
      case "run_python": {
        const path = safePath(args.path);
        if (!/\.py$/i.test(path) || !files.some(f => f.name === path)) throw new Error("Python source file not found.");
        return redact(await execute(signal => this.host.python({ ...project, files }, path, args.test === true, signal)));
      }
      case "get_git_status": {
        const status = await this.host.git("gitStatus", {}) as { branch?: string; rows?: [string, number, number, number][] };
        return { branch: status.branch, rows: status.rows?.filter(row => files.some(file => file.name === row[0])) ?? [] };
      }
      case "get_git_history": return redact(await this.host.git("gitHistory", {}));
      case "get_git_diff": {
        const path = safePath(args.path);
        if (!files.some(f => f.name === path)) throw new Error("Safe source file not found.");
        const diff = await this.host.git("gitDiff", { path }) as { before?: string; after?: string };
        if (![diff.before, diff.after].every(content => typeof content === "string" && safeContextFile({ id: "", name: path, lang: "js", content }) && !containsCredential(content))) throw new Error("Protected Git content.");
        return diff;
      }
      case "propose_git_change": {
        const paths = (args.paths as string[]).map(safePath);
        if (new Set(paths).size !== paths.length || paths.some(path => !files.some(file => file.name === path)))
          throw new Error("Select distinct safe source files.");
        if (args.operation === "commit" && (!args.message?.trim() || !args.name?.trim() || !args.email))
          throw new Error("Commit message and author are required.");
        const status = await this.host.git("gitStatus", { includeRevision: true }) as { rows?: [string, number, number, number][]; gitRevision?: number };
        if (!status.rows || status.gitRevision === undefined) throw new Error("Local Git status unavailable.");
        if (args.operation === "commit") {
          const staged = status.rows.filter(([, head, , index]) => head !== index).map(([path]) => path).sort();
          if (JSON.stringify(staged) !== JSON.stringify([...paths].sort())) throw new Error("Commit paths must match all staged files.");
        }
        const sourceRevision = await revision();
        if (!unchanged()) throw new Error("Revision conflict.");
        if (this.proposals.size >= 20) throw new Error("Too many pending proposals.");
        const id = crypto.randomUUID();
        const gitChange: GitChange = { operation: args.operation, paths, message: args.message, name: args.name, email: args.email, status: JSON.stringify(status), gitRevision: status.gitRevision };
        this.proposals.set(id, { revision: sourceRevision, changes: [], approved: false, gitChange });
        return { proposalId: id, approvalRequired: true, operation: gitChange.operation, paths };
      }
      case "apply_git_change": {
        const proposal = this.proposals.get(args.proposalId);
        if (!proposal?.approved || !proposal.gitChange) throw new Error("Git proposal missing or awaiting user approval.");
        if (proposal.revision !== await revision() || !unchanged()) throw new Error("Revision conflict. Prepare a new proposal.");
        const change = proposal.gitChange;
        const status = await this.host.git("gitStatus", { includeRevision: true });
        if (JSON.stringify(status) !== change.status || !unchanged()) throw new Error("Git status changed. Prepare a new proposal.");
        // Consume before awaiting: a retried request must never repeat a commit.
        this.proposals.delete(args.proposalId);
        const operation = change.operation === "stage" ? "gitStage" : change.operation === "unstage" ? "gitUnstage" : "gitCommit";
        return await this.host.git(operation, change.operation === "commit"
          ? { message: change.message, name: change.name, email: change.email, gitRevision: change.gitRevision }
          : { paths: change.paths, gitRevision: change.gitRevision });
      }
      case "create_checkpoint": await this.host.checkpoint(); return { saved: true };
      case "list_checkpoints": return this.host.checkpoints();
      case "restore_checkpoint": {
        if (args.revision !== await revision() || !unchanged()) throw new Error("Revision conflict.");
        if (!(await this.host.checkpoints()).some(item => item.id === args.id)) throw new Error("Checkpoint unavailable.");
        if (this.proposals.size >= 20) throw new Error("Too many pending proposals.");
        const id = crypto.randomUUID();
        this.proposals.set(id, { revision: args.revision, changes: [], approved: false, restoreId: args.id });
        return { proposalId: id, approvalRequired: true };
      }
      default: throw new Error("Unsupported operation.");
    }
  }
}
