import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readVibeActivity, readVibeTasks, saveVibeActivity, saveVibeTasks } from "./vibeTasks";
import { normalizeThread } from "./codeStudioVibePresentation";

describe("Vibe task persistence", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("isolates task metadata and selections by project", () => {
    const task = { id: "t", title: "Review", objective: "Check imports", archived: false, createdAt: 1 };
    saveVibeTasks("p", { tasks: [task], configurations: { a: { provider: "google", model: "model", contextIds: ["file"] } } });
    expect(readVibeTasks("p").tasks[0]).toMatchObject(task);
    expect(readVibeTasks("p").configurations.a).toMatchObject({ provider: "google", model: "model", contextIds: ["file"] });
    expect(readVibeTasks("other").tasks).toEqual([]);
  });
  it("marks historical running operations as interrupted", () => {
    saveVibeActivity("p", "a", [{ id: "1", label: "Response", state: "running", detail: "Generating", time: 1 }]);
    expect(readVibeActivity("p", "a")[0]).toMatchObject({ state: "cancelled", detail: expect.stringContaining("Interrupted") });
    expect(readVibeActivity("p", "b")).toEqual([]);
    expect(normalizeThread({ id: "a", title: "Review", taskId: "t", messages: [], running: true }))
      .toMatchObject({ taskId: "t", interrupted: true });
  });
});
