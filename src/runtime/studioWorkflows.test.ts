import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { writeProjectText } from "./codeStudioFilesystem";
import { readWorkflows, StudioWorkflows, workflowConfigSchema, WORKFLOW_FILE, type WorkflowHost } from "./studioWorkflows";

function host(): WorkflowHost {
  return { diagnostics: () => [], preview: () => ({ started: true }), previewStatus: () => ({ status: "running" }),
    python: async () => ({}), checkpoint: () => ({ saved: true }) };
}
function project(steps: unknown[], stopOnFailure = true) {
  return writeProjectText(makeProject("Workflow test"), WORKFLOW_FILE, JSON.stringify({ version: 1, workflows: { Check: { steps, stopOnFailure } } }));
}
async function settled(engine: StudioWorkflows, id: string) {
  for (let i = 0; i < 100; i++) {
    const status = engine.status(id);
    if (status.status !== "running") return status;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  throw new Error("Workflow did not settle");
}
describe("portable development workflows", () => {
  it("rejects executable steps, unsafe paths and unbounded timeouts", () => {
    for (const step of [{ type: "shell", command: "echo hi" }, { type: "python", path: "../secret.py" }, { type: "build", timeoutMs: 999999 }]) {
      expect(workflowConfigSchema.safeParse({ version: 1, workflows: { Check: { steps: [step] } } }).success).toBe(false);
    }
  });
  it("runs ordered steps from a project file", async () => {
    const h = host(), preview = vi.spyOn(h, "preview");
    const p = project([{ type: "diagnostics" }, { type: "preview" }, { type: "preview-status" }, { type: "checkpoint" }]);
    expect(Object.keys(readWorkflows(p).workflows)).toEqual(["Check"]);
    const engine = new StudioWorkflows(h), run = engine.start(p, "Check");
    const result = await settled(engine, run.id);
    expect(result.status).toBe("passed");
    expect(result.steps.map(s => s.type)).toEqual(["diagnostics", "preview", "preview-status", "checkpoint"]);
    expect(preview).toHaveBeenCalledWith(false);
  });
  it("stops on failure and can run again", async () => {
    const h = host(); h.diagnostics = () => [{ kind: "error" }];
    const engine = new StudioWorkflows(h), p = project([{ type: "diagnostics" }, { type: "checkpoint" }]);
    const result = await settled(engine, engine.start(p, "Check").id);
    expect(result.status).toBe("failed"); expect(result.steps).toHaveLength(1);
    h.diagnostics = () => [];
    expect((await settled(engine, engine.start(p, "Check").id)).status).toBe("passed");
  });
  it("cancels an outstanding step and enforces timeouts", async () => {
    const h = host(); h.diagnostics = () => new Promise(() => {});
    const engine = new StudioWorkflows(h), p = project([{ type: "diagnostics", timeoutMs: 100 }]);
    const run = engine.start(p, "Check"); engine.cancel(run.id);
    expect((await settled(engine, run.id)).status).toBe("cancelled");
    expect((await settled(engine, engine.start(p, "Check").id)).status).toBe("failed");
  });
});
