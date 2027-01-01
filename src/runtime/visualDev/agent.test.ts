import { describe, expect, it, vi } from "vitest";
import { makeProject } from "../../components/Utilities/codePlaygroundHelpers";
import { RuniumMcpWorkspace, type McpWorkspaceHost } from "../runiumMcpWorkspace";

function fixture() {
  let project = makeProject("Visual agent", "website");
  const html = project.files.find(f => f.name === "index.html")!;
  html.content = '<!doctype html><html><head><title>Home</title></head><body><h1>Hello &amp; welcome</h1><a href="settings.html">Settings</a></body></html>';
  project.files.push({ ...html, id: crypto.randomUUID(), name: "settings.html", content: '<!doctype html><html><body><button>Save</button></body></html>' },
    { ...html, id: crypto.randomUUID(), name: "unused.html", content: '<!doctype html><html><body><p>Unused</p></body></html>' });
  const host: McpWorkspaceHost = {
    project: () => project, activeFile: () => html.id,
    replace: async (before, after, valid) => { if (!valid() || project !== before) throw new Error("Conflict"); project = after; },
    checkpoint: async () => ({}), checkpoints: async () => [], checkpointProject: async () => undefined,
    preview: () => ({}), inspectPreview: async () => ({}), runPreview: () => ({}), consoleOutput: () => [],
    python: async () => ({}), git: async () => ({}), diagnostics: () => [],
  };
  return { host, current: () => project };
}

describe("visual MCP operations", () => {
  it("discovers linked pages and inspects a lazy source without hydrating the project", async () => {
    const f = fixture();
    const file = f.current().files.find(item => item.name === "settings.html")!;
    const content = file.content;
    file.content = ""; file.unloaded = true;
    f.host.readFile = vi.fn(async id => { expect(id).toBe(file.id); return content; });
    f.host.ensureProject = vi.fn(async () => { throw new Error("Unexpected hydration"); });
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", () => true);
    const pages = await workspace.invoke("list_visual_pages", {}) as { pages: { path: string }[] };
    expect(pages.pages.map(p => p.path)).toEqual(["index.html", "settings.html"]);
    const search = await workspace.invoke("inspect_visual_elements", { page: "settings.html", role: "button" }) as { fileRevision: string; elements: { elementId: string }[] };
    expect(search.elements).toHaveLength(1);
    await expect(workspace.invoke("inspect_visual_element", { page: "settings.html", fileRevision: search.fileRevision, elementId: search.elements[0]!.elementId }))
      .resolves.toMatchObject({ label: "Save", rendered: false });
    expect(f.host.ensureProject).not.toHaveBeenCalled();
    await expect(workspace.invoke("propose_visual_edits", {})).rejects.toThrow("Permission");
    workspace.close();
  });

  it("plans, approves and applies the shared source operation with revision checks", async () => {
    const f = fixture();
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "review", () => true);
    const search = await workspace.invoke("inspect_visual_elements", { page: "index.html", role: "heading" }) as { fileRevision: string; elements: { elementId: string }[] };
    expect(search.elements[0]).toMatchObject({ label: "Hello & welcome" });
    const info = await workspace.invoke("get_workspace_info", {}) as { revision: string };
    const args = { page: "index.html", revision: info.revision, fileRevision: search.fileRevision,
      edits: [{ kind: "text", elementId: search.elements[0]!.elementId, value: "New <title>" }] };
    await expect(workspace.invoke("propose_visual_edits", { ...args, dryRun: true })).resolves.toMatchObject({ dryRun: true });
    expect(workspace.pending()).toHaveLength(0);
    const proposal = await workspace.invoke("propose_visual_edits", args) as { proposalId: string };
    await expect(workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId })).rejects.toThrow("approval");
    workspace.approve(proposal.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files.find(item => item.name === "index.html")!.content).toContain("New &lt;title&gt;");
    await expect(workspace.invoke("propose_visual_edits", args)).rejects.toThrow("Revision conflict");
    workspace.close();
  });

  it("requires approval for structural edits even in edit mode", async () => {
    const f = fixture();
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "edit", () => true);
    const search = await workspace.invoke("inspect_visual_elements", { page: "index.html", role: "heading" }) as { fileRevision: string; elements: { elementId: string }[] };
    const info = await workspace.invoke("get_workspace_info", {}) as { revision: string };
    const args = { page: "index.html", revision: info.revision, fileRevision: search.fileRevision,
      edits: [{ kind: "duplicate", elementId: search.elements[0]!.elementId }] };
    const proposal = await workspace.invoke("propose_visual_edits", args) as { proposalId: string; approvalRequired: boolean };
    expect(proposal.approvalRequired).toBe(true);
    await expect(workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId })).rejects.toThrow("approval");
    workspace.approve(proposal.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files.find(item => item.name === "index.html")!.content.match(/<h1>/g)).toHaveLength(2);
    workspace.close();
  });
});
