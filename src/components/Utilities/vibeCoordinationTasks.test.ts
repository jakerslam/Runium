import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalCoordinationProvider } from "../../runtime/coordination/providers";
import { archiveVibeCoordinationTask, createVibeCoordinationTask, deleteVibeCoordinationTask, loadVibeCoordinationTasks, updateVibeCoordinationTask } from "./vibeCoordinationTasks";

describe("Vibe Development Coordination tasks", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("migrates existing IDs once and respects subsequent board changes", async () => {
    const old = { id: "legacy", title: "Review", objective: "Check paths", archived: false, createdAt: 1 };
    expect((await loadVibeCoordinationTasks("p", [old]))[0]?.id).toBe("legacy");
    const board = new LocalCoordinationProvider("p");
    await board.updateTask("legacy", { expectedRevision: 1, title: "Board title", acceptanceCriteria: ["Tests pass"] });
    expect((await loadVibeCoordinationTasks("p", [old]))[0]).toMatchObject({ title: "Board title", acceptanceCriteria: ["Tests pass"] });
    await board.deleteLocalTask("legacy", 2);
    expect(await loadVibeCoordinationTasks("p", [old])).toEqual([]);
  });

  it("creates, edits, archives and deletes through the scoped provider", async () => {
    const task = await createVibeCoordinationTask("p", "Implement", "Add tests");
    expect((await new LocalCoordinationProvider("p").loadSnapshot()).tasks[0]?.id).toBe(task.id);
    expect(await loadVibeCoordinationTasks("other", [])).toEqual([]);
    expect(await updateVibeCoordinationTask("p", task.id, { title: "Review", objective: "Verify" })).toMatchObject({ title: "Review", objective: "Verify" });
    const archived = await archiveVibeCoordinationTask("p", task.id, true);
    expect(archived).toMatchObject({ archived: true, previousStatus: "backlog" });
    expect(await archiveVibeCoordinationTask("p", task.id, false, archived.previousStatus)).toMatchObject({ archived: false });
    await deleteVibeCoordinationTask("p", task.id);
    expect(await loadVibeCoordinationTasks("p", [])).toEqual([]);
  });
});
