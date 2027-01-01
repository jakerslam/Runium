import { z } from "zod";
import { coordinationRegistry } from "./coordinationRegistry.mjs";
import { collaborationRegistry } from "./collaborationRegistry.mjs";

const path = z.string().min(1).max(1024);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
const changes = z.array(z.object({ path, content: z.string().max(100000) }).strict()).min(1).max(20);
export const modes = ["read", "review", "edit", "development"];
const all = ["read", "review", "edit", "development"];
const editing = ["review", "edit", "development"];
const development = ["development"];
const visualId = z.string().regex(/^\d{1,8}$/);
const visualRevision = z.string().regex(/^[a-f0-9]{64}$/);
const visualEdit = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), elementId: visualId, value: z.string().max(1000) }).strict(),
  z.object({ kind: z.literal("style"), elementId: visualId, property: z.string().min(1).max(40), value: z.string().min(1).max(150) }).strict(),
  z.object({ kind: z.literal("duplicate"), elementId: visualId }).strict(),
  z.object({ kind: z.literal("delete"), elementId: visualId }).strict(),
  z.object({ kind: z.literal("move"), elementId: visualId, direction: z.enum(["up", "down"]) }).strict(),
  z.object({ kind: z.literal("insert"), elementId: visualId, tag: z.enum(["p", "h2", "section", "button"]), text: z.string().max(1000) }).strict(),
]);
export const registry = {
  list_visual_pages: { description: "List HTML documents reachable through authored links from the entry document. Other routing systems are not inferred.", modes: all, schema: z.object({}).strict() },
  inspect_visual_elements: { description: "Search authored HTML elements on a page. Returns source scoped IDs and file revision. Styles and labels are source based, not rendered.", modes: all, schema: z.object({
    page: path, fileRevision: visualRevision.optional(), parentId: visualId.optional(), role: z.string().max(40).optional(),
    query: z.string().max(120).optional(), offset: z.number().int().min(0).max(5000).default(0), limit: z.number().int().min(1).max(100).default(25),
  }).strict() },
  inspect_visual_element: { description: "Inspect one authored HTML element and its inline styles at a file revision. Rendered geometry requires inspect_preview.", modes: all, schema: z.object({ page: path, fileRevision: visualRevision, elementId: visualId }).strict() },
  propose_visual_edits: { description: "Plan text, inline style or a single structural edit using Visual Dev. Supply workspace and file revisions. Dry run returns impact; apply proposals with apply_file_changes. Structural edits require approval.", modes: editing, schema: z.object({
    page: path, revision, fileRevision: visualRevision, edits: z.array(visualEdit).min(1).max(20), dryRun: z.boolean().default(false),
  }).strict() },
  run_code_mode: { description: "Experimental read-only Code Mode. Omit code to discover authorized tool signatures. Requires explicit enablement in Runium.", modes: all, schema: z.object({ code: z.string().min(1).max(32000).optional() }).strict() },
  get_workspace_info: { description: "Inspect the paired project and revision.", modes: all, schema: z.object({}).strict() },
  get_project_structure: { description: "List safe project paths.", modes: all, schema: z.object({}).strict() },
  get_runtime_capabilities: { description: "Inspect browser runtime, test conventions, package limits, permissions and approval requirements.", modes: all, schema: z.object({}).strict() },
  get_active_file: { description: "Inspect the active safe source file name.", modes: all, schema: z.object({}).strict() },
  get_workspace_status: { description: "Inspect connection and project revision.", modes: all, schema: z.object({}).strict() },
  list_files: { description: "List safe source files.", modes: all, schema: z.object({}).strict() },
  read_file: { description: "Read a safe source file. Optional inclusive line range returns a content ID instead of a project revision.", modes: all, schema: z.object({ path, startLine: z.number().int().min(1).max(100000).optional(), endLine: z.number().int().min(1).max(100000).optional() }).strict() },
  search_files: { description: "Search safe source files for literal text.", modes: all, schema: z.object({ query: z.string().min(1).max(500) }).strict() },
  create_file: { description: "Propose a new source file at a project-relative path.", modes: editing, schema: z.object({ revision, path, content: z.string().max(100000) }).strict() },
  rename_file: { description: "Propose renaming a source file in its directory.", modes: editing, schema: z.object({ revision, path, destination: path }).strict() },
  move_file: { description: "Propose moving a source file to an existing directory.", modes: editing, schema: z.object({ revision, path, destination: path }).strict() },
  delete_file: { description: "Propose deleting a source file. User approval is always required.", modes: editing, schema: z.object({ revision, path }).strict() },
  propose_text_replacements: { description: "Prepare revision-bound exact text replacements in existing safe files. Each oldText must occur exactly once; operations run in order and the proposal is atomic. Apply via apply_file_changes; review mode requires approval.", modes: editing, schema: z.object({ revision, replacements: z.array(z.object({ path, oldText: z.string().min(1).max(20000), newText: z.string().max(20000) }).strict()).min(1).max(20) }).strict() },
  propose_file_changes: { description: "Prepare a revision-bound multi-file proposal for review.", modes: editing, schema: z.object({ revision, changes }).strict() },
  apply_file_changes: { description: "Apply a proposal after approval in review mode.", modes: editing, schema: z.object({ proposalId: z.string().uuid() }).strict() },
  query_symbol: { description: "Query TypeScript definitions, references, symbols or hover in safe project files. Offsets are UTF-16 positions.", modes: all, schema: z.object({ path, offset: z.number().int().min(0).max(100000), kind: z.enum(["definition", "references", "symbols", "hover"]) }).strict() },
  export_files: { description: "Export up to 20 safe source files as a bounded ZIP encoded in base64.", modes: all, schema: z.object({ paths: z.array(path).min(1).max(20) }).strict() },
  list_workflows: { description: "List portable project workflows.", modes: all, schema: z.object({}).strict() },
  list_development_tasks: { description: "Discover project tasks and runtime limitations without executing scripts.", modes: all, schema: z.object({}).strict() },
  run_development_task: { description: "Run a supported browser task and its dependencies. Use workflow status and cancellation tools for the returned run.", modes: development, schema: z.object({ id: z.string().min(1).max(160) }).strict() },
  inspect_source_architecture: { description: "Inspect bounded source dependencies and dependents for a safe project file.", modes: all, schema: z.object({ path }).strict() },
  get_workflow: { description: "Read a named project workflow.", modes: all, schema: z.object({ name: z.string().min(1).max(64) }).strict() },
  run_workflow: { description: "Start a named workflow in the paired project.", modes: development, schema: z.object({ name: z.string().min(1).max(64) }).strict() },
  get_workflow_status: { description: "Inspect a workflow run and its step results.", modes: development, schema: z.object({ id: z.string().uuid() }).strict() },
  cancel_workflow: { description: "Cancel a workflow run.", modes: development, schema: z.object({ id: z.string().uuid() }).strict() },
  build_project: { description: "Build the paired project in the browser.", modes: development, schema: z.object({}).strict() },
  cancel_execution: { description: "Cancel an active browser build, test, or Python execution by operation ID.", modes: development, schema: z.object({ id: z.string().uuid() }).strict() },
  get_build_output: { description: "Inspect diagnostics from the last browser build.", modes: all, schema: z.object({}).strict() },
  get_build_status: { description: "Inspect the last build result in this connection.", modes: all, schema: z.object({}).strict() },
  discover_tests: { description: "List *.test.* and *.spec.* JavaScript/TypeScript files without executing them. Register cases with test(name, callback) or it(name, callback).", modes: all, schema: z.object({}).strict() },
  run_tests: { description: "Run a discovered browser test file. Use named test/it cases; standalone assertions register no tests. Compilation and execution failures are returned as failed results.", modes: development, schema: z.object({ path }).strict() },
  get_diagnostics: { description: "Inspect project diagnostics.", modes: all, schema: z.object({}).strict() },
  get_preview_status: { description: "Inspect preview status.", modes: all, schema: z.object({}).strict() },
  inspect_preview: { description: "Inspect a bounded element summary in the running paired preview.", modes: development, schema: z.object({ selector: z.string().min(1).max(128).optional() }).strict() },
  run_preview: { description: "Start the paired project preview.", modes: development, schema: z.object({}).strict() },
  stop_preview: { description: "Stop the paired project preview.", modes: development, schema: z.object({}).strict() },
  get_console_output: { description: "Inspect recent preview console messages.", modes: development, schema: z.object({}).strict() },
  run_python: { description: "Run a Python project entry in the browser kernel. May download runtime dependencies.", modes: development, schema: z.object({ path, test: z.boolean().optional() }).strict() },
  get_git_status: { description: "Inspect local Git status.", modes: all, schema: z.object({}).strict() },
  get_git_history: { description: "Inspect local Git history.", modes: all, schema: z.object({}).strict() },
  get_git_diff: { description: "Inspect the local Git diff for a safe source file.", modes: all, schema: z.object({ path }).strict() },
  propose_git_change: { description: "Prepare a local Git stage, unstage or commit for explicit user approval. Never publishes remotely.", modes: development, schema: z.object({
    operation: z.enum(["stage", "unstage", "commit"]), paths: z.array(path).min(1).max(100),
    message: z.string().min(1).max(2000).optional(), name: z.string().min(1).max(200).optional(), email: z.string().email().max(320).optional(),
  }).strict() },
  apply_git_change: { description: "Apply an explicitly approved local Git change.", modes: development, schema: z.object({ proposalId: z.string().uuid() }).strict() },
  create_checkpoint: { description: "Save a recovery checkpoint.", modes: editing, schema: z.object({}).strict() },
  restore_checkpoint: { description: "Prepare a checkpoint restoration for explicit user approval.", modes: editing, schema: z.object({ id: z.string().min(1).max(200), revision }).strict() },
  list_checkpoints: { description: "List project recovery checkpoints.", modes: all, schema: z.object({}).strict() },
  ...coordinationRegistry,
  ...collaborationRegistry,
};
