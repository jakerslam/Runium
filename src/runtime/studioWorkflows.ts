import { z } from "zod";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import { waitForStudioTask } from "./codeStudioAbort";
import { buildStudioProject } from "./codeStudioBuild";
import { discoverStudioTests } from "./codeStudioTestDiscovery";
import { runStudioTests } from "../components/Utilities/codeStudioTests";

export const WORKFLOW_FILE = "runium.workflows.json";
const path = z.string().min(1).max(1024).refine(p => !p.startsWith("/") && !p.includes("\\") && p.split("/").every(s => s && s !== "." && s !== ".." && !s.startsWith(".")), "Use a relative project path.");
const options = { timeoutMs: z.number().int().min(100).max(120000).optional() };
const step = z.discriminatedUnion("type", [
  z.object({ type: z.literal("diagnostics"), ...options }).strict(),
  z.object({ type: z.literal("build"), entry: path.optional(), ...options }).strict(),
  z.object({ type: z.literal("test"), path: path.optional(), filter: z.string().max(200).optional(), ...options }).strict(),
  z.object({ type: z.literal("preview"), ...options }).strict(),
  z.object({ type: z.literal("preview-status"), ...options }).strict(),
  z.object({ type: z.literal("python"), path, ...options }).strict(),
  z.object({ type: z.literal("checkpoint"), ...options }).strict(),
]);
export const workflowSchema = z.object({ steps: z.array(step).min(1).max(20), stopOnFailure: z.boolean().optional() }).strict();
export const workflowConfigSchema = z.object({
  version: z.literal(1),
  workflows: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9 _-]{0,63}$/), workflowSchema).refine(v => Object.keys(v).length <= 30, "Too many workflows."),
}).strict();
export type StudioWorkflow = z.infer<typeof workflowSchema>;
export type WorkflowConfig = z.infer<typeof workflowConfigSchema>;
export const defaultWorkflows: WorkflowConfig = { version: 1, workflows: {
  "Run application": { steps: [{ type: "build" }, { type: "preview" }, { type: "preview-status" }] },
  "Validate application": { steps: [{ type: "diagnostics" }, { type: "build" }, { type: "test" }] },
} };
export function readWorkflows(project: SandboxProject): WorkflowConfig {
  const file = project.files.find(f => f.name === WORKFLOW_FILE);
  return file ? workflowConfigSchema.parse(JSON.parse(file.content)) : structuredClone(defaultWorkflows);
}
export type WorkflowHost = {
  diagnostics(): unknown | Promise<unknown>;
  preview(stop: boolean): unknown | Promise<unknown>;
  previewStatus(): unknown | Promise<unknown>;
  python(project: SandboxProject, path: string, test: boolean, signal: AbortSignal): Promise<unknown>;
  checkpoint(): unknown | Promise<unknown>;
};
export type WorkflowStepResult = { type: string; status: "passed" | "failed" | "cancelled"; durationMs: number; output?: unknown; error?: string };
export type WorkflowRun = { id: string; name: string; status: "running" | "passed" | "failed" | "cancelled"; steps: WorkflowStepResult[]; currentStep?: number };
export class StudioWorkflows {
  private runs = new Map<string, WorkflowRun>();
  private controllers = new Map<string, AbortController>();
  constructor(private host: WorkflowHost) {}
  status(id: string) {
    const run = this.runs.get(id);
    if (!run) throw new Error("Workflow run not found.");
    return structuredClone(run);
  }
  cancel(id: string) {
    const controller = this.controllers.get(id);
    if (!controller) throw new Error("Active workflow not found.");
    controller.abort();
  }
  close() { for (const controller of this.controllers.values()) controller.abort(); }
  start(project: SandboxProject, name: string) {
    const config = readWorkflows(project);
    const workflow = config.workflows[name];
    if (!workflow || !Object.hasOwn(config.workflows, name)) throw new Error("Workflow not found.");
    return this.startDefinition(project, name, workflow);
  }
  startDefinition(project: SandboxProject, name: string, workflow: StudioWorkflow) {
    if (this.controllers.size) throw new Error("A workflow is already running.");
    const id = crypto.randomUUID();
    const controller = new AbortController();
    const run: WorkflowRun = { id, name, status: "running", steps: [] };
    this.runs.set(id, run); this.controllers.set(id, controller);
    for (const [old] of this.runs) if (this.runs.size > 20 && old !== id && !this.controllers.has(old)) this.runs.delete(old);
    void this.execute(project, workflow, run, controller.signal).finally(() => this.controllers.delete(id));
    return this.status(id);
  }
  private async execute(project: SandboxProject, workflow: StudioWorkflow, run: WorkflowRun, signal: AbortSignal) {
    let failed = false;
    try {
      for (const [index, item] of workflow.steps.entries()) {
        if (signal.aborted) break;
        run.currentStep = index;
        const start = Date.now();
        const stepSignal = AbortSignal.any([signal, AbortSignal.timeout(item.timeoutMs ?? 60000)]);
        try {
          const output = await waitForStudioTask(this.perform(project, item, stepSignal), stepSignal);
          if (stepSignal.aborted) throw new Error("Step cancelled or timed out.");
          const bad = output && typeof output === "object" && ("failed" in output && output.failed === true || "status" in output && ["failed", "error"].includes(String(output.status)));
          if (bad) failed = true;
          run.steps.push({ type: item.type, status: bad ? "failed" : "passed", durationMs: Date.now() - start, output });
        } catch (error) {
          failed = true;
          run.steps.push({ type: item.type, status: signal.aborted ? "cancelled" : "failed", durationMs: Date.now() - start, error: error instanceof Error ? error.message.slice(0, 300) : "Step failed." });
        }
        if (signal.aborted || failed && workflow.stopOnFailure !== false) break;
      }
    } catch { failed = true; }
    run.status = signal.aborted ? "cancelled" : failed ? "failed" : "passed";
    delete run.currentStep;
  }
  private async perform(project: SandboxProject, item: StudioWorkflow["steps"][number], signal: AbortSignal): Promise<unknown> {
    if (signal.aborted) throw new Error("Step cancelled.");
    switch (item.type) {
      case "diagnostics": {
        const diagnostics = await this.host.diagnostics();
        return { diagnostics, failed: Array.isArray(diagnostics) && diagnostics.some(d => d && (d.kind === "error" || d.severity === "error")) };
      }
      case "build": {
        const result = await buildStudioProject(project, item.entry, signal);
        return { status: result.status, diagnostics: result.structuredDiagnostics, durationMs: result.durationMs };
      }
      case "test": {
        const tests = discoverStudioTests(project).filter(t => !item.path || t.path === item.path);
        if (!tests.length) throw new Error("No supported test files found.");
        const results = [];
        for (const test of tests) results.push(...await runStudioTests(project, test.path, signal, item.filter ?? ""));
        return { results, failed: results.some(r => !r.passed && !r.skipped) };
      }
      case "preview": return this.host.preview(false);
      case "preview-status": return this.host.previewStatus();
      case "python":
        if (!project.files.some(f => f.name === item.path && /\.py$/i.test(f.name))) throw new Error("Python entry not found.");
        return this.host.python(project, item.path, false, signal);
      case "checkpoint": return this.host.checkpoint();
    }
  }
}
