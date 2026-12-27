import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { loadLibraryProject } from "./codePlaygroundStorage";
import { markProjectRevision } from "./projectFileStorage";
import { readProjectForAgent } from "./useProjectBodyLoading";

vi.mock("./codePlaygroundStorage", () => ({
  loadLibraryProject: vi.fn(),
  loadProjectFileContent: vi.fn(),
}));

describe("detached agent snapshots", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fills only unloaded files and preserves unsaved editor changes", async () => {
    const full = makeProject("Snapshot");
    const baseline = markProjectRevision(structuredClone(full), 3);
    const visible = structuredClone(full);
    visible.files[0] = { ...visible.files[0]!, content: "", unloaded: true };
    visible.files[1] = { ...visible.files[1]!, content: "unsaved" };
    vi.mocked(loadLibraryProject).mockResolvedValue(markProjectRevision(full, 3));
    const snapshot = await readProjectForAgent(visible, baseline);
    expect(snapshot.files[0]?.content).toBe(full.files[0]?.content);
    expect(snapshot.files[0]?.unloaded).toBeUndefined();
    expect(snapshot.files[1]?.content).toBe("unsaved");
    expect(visible.files[0]?.unloaded).toBe(true);
    expect(visible.files[0]?.content).toBe("");
  });

  it("rejects stale storage revisions and missing file bodies", async () => {
    const full = makeProject("Snapshot");
    const baseline = markProjectRevision(structuredClone(full), 3);
    const visible = structuredClone(full);
    visible.files[0] = { ...visible.files[0]!, content: "", unloaded: true };
    vi.mocked(loadLibraryProject).mockResolvedValue(markProjectRevision(full, 4));
    await expect(readProjectForAgent(visible, baseline)).rejects.toThrow("another tab");
    vi.mocked(loadLibraryProject).mockResolvedValue(markProjectRevision({ ...full, files: [] }, 3));
    await expect(readProjectForAgent(visible, baseline)).rejects.toThrow("missing");
  });
});
