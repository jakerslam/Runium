import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
import {
  addSimpleDevPanel,
  assignSimpleDevPanelFile,
  createDefaultSimpleDevLayout,
  loadSimpleDevLayout,
  reconcileSimpleDevLayout,
  recordSimpleDevRecent,
  simpleDevRecentFiles,
  removeSimpleDevPanel,
  saveSimpleDevLayout,
  setSimpleDevPreset,
} from "./simpleDevLayout";

const files: SandboxProject["files"] = [
  { id: "f-html", name: "index.html", lang: "html", content: "<h1>Hi</h1>" },
  { id: "f-css", name: "styles.css", lang: "css", content: "body {}" },
  { id: "f-js1", name: "main.js", lang: "js", content: "console.log(1);" },
  { id: "f-js2", name: "utils.js", lang: "js", content: "export const add = (a, b) => a + b;" },
  { id: "f-img", name: "logo.png", lang: "js", content: "data:image/png;base64,AA==" },
];

describe("simpleDevLayout", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      clear: () => { store.clear(); },
    });
  });

  it("creates the familiar Classic HTML/CSS/JS default layout", () => {
    const layout = createDefaultSimpleDevLayout(files);
    expect(layout.preset).toBe("classic");
    expect(layout.panels.map(p => p.fileId)).toEqual(["f-html", "f-css", "f-js1"]);
    expect(layout.previewVisible).toBe(true);
  });

  it("allows adding multiple JS panels and referencing the same file in two panels", () => {
    const base = createDefaultSimpleDevLayout(files);
    const withSecondJs = addSimpleDevPanel(base, "f-js2");
    expect(withSecondJs.preset).toBe("custom");
    expect(withSecondJs.panels).toHaveLength(4);

    const duplicated = addSimpleDevPanel(withSecondJs, "f-js1");
    expect(duplicated.panels.filter(p => p.fileId === "f-js1")).toHaveLength(2);
  });

  it("prevents closing the last remaining panel and clears maximizedId when closed", () => {
    const single = createDefaultSimpleDevLayout(files, "focused");
    expect(removeSimpleDevPanel(single, single.panels[0]!.id).panels).toHaveLength(1);

    const two = addSimpleDevPanel(single, "f-js1");
    const withMax = { ...two, maximizedPanelId: two.panels[1]!.id };
    const closed = removeSimpleDevPanel(withMax, two.panels[1]!.id);
    expect(closed.panels).toHaveLength(1);
    expect(closed.maximizedPanelId).toBeUndefined();
  });

  it("assigns arbitrary files and reconciles deleted files safely", () => {
    const base = createDefaultSimpleDevLayout(files);
    const reassigned = assignSimpleDevPanelFile(base, base.panels[0]!.id, "f-js2");
    expect(reassigned.panels[0]!.fileId).toBe("f-js2");

    const remainingFiles = files.filter(f => f.id !== "f-css");
    const reconciled = reconcileSimpleDevLayout(reassigned, remainingFiles);
    expect(reconciled.panels.some(p => p.fileId === "f-css")).toBe(false);
    expect(reconciled.panels.length).toBeGreaterThanOrEqual(1);
  });

  it("persists and restores per-project layouts independently", () => {
    const custom = addSimpleDevPanel(createDefaultSimpleDevLayout(files), "f-js2");
    saveSimpleDevLayout("proj-a", custom);
    const restoredA = loadSimpleDevLayout("proj-a", files);
    const restoredB = loadSimpleDevLayout("proj-b", files);
    expect(restoredA.panels).toHaveLength(4);
    expect(restoredB.panels).toHaveLength(3);
  });

  it("switches layout presets cleanly without losing files", () => {
    const base = createDefaultSimpleDevLayout(files);
    const quad = setSimpleDevPreset(base, "quad", files);
    expect(quad.preset).toBe("quad");
    expect(quad.panels).toHaveLength(4);
    expect(quad.previewVisible).toBe(true);

    const focused = setSimpleDevPreset(quad, "focused", files);
    expect(focused.preset).toBe("focused");
    expect(focused.panels).toEqual(quad.panels);
    expect(focused.previewVisible).toBe(false);
  });
});

it("deduplicates recent IDs, preserves renames and removes deleted files", () => {
  let layout = createDefaultSimpleDevLayout(files);
  for (const id of ["f-js2", "f-js1", "f-js2"]) layout = recordSimpleDevRecent(layout, id);
  expect(simpleDevRecentFiles(layout, files).slice(0, 2).map(f => f.id)).toEqual(["f-js2", "f-js1"]);
  const renamed = files.map(f => f.id === "f-js2" ? { ...f, name: "src/renamed.js" } : f);
  expect(simpleDevRecentFiles(layout, renamed)[0]?.name).toBe("src/renamed.js");
  const next = reconcileSimpleDevLayout(layout, renamed.filter(f => f.id !== "f-js2"));
  expect(next.recentFileIds).not.toContain("f-js2");
});
