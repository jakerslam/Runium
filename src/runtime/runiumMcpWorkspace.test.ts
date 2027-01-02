import { describe, expect, it, vi } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { makeProject } from "../components/Utilities/codePlaygroundHelpers";
import { RuniumMcpWorkspace, type McpWorkspaceHost } from "./runiumMcpWorkspace";
import { studioProjectRevisionId, studioSha256Hex } from "./codeStudioRevision";
import { retainUnloadedAgentFiles } from "../components/Utilities/useProjectBodyLoading";

function fixture() {
  let project = makeProject("MCP test");
  let active = true;
  const snapshots = new Map<string, typeof project>();
  const host: McpWorkspaceHost = {
    project: () => project, activeFile: () => project.files[0]?.id,
    replace: async (expected, next, valid) => { if (!valid() || project !== expected) throw new Error("Conflict"); project = next; },
    checkpoint: async () => ({}), checkpoints: async () => [...snapshots.keys()].map(id => ({ id, createdAt: 0 })),
    checkpointProject: async id => snapshots.get(id),
    runPreview: () => ({}), inspectPreview: async selector => ({ selector }), consoleOutput: () => [], python: async () => ({}), git: async () => ({}), diagnostics: () => [], preview: () => ({ status: "running" }),
  };
  return { host, current: () => project, valid: () => active, revoke: () => { active = false; }, snapshots };
}

describe("local MCP workspace", () => {
  it("requires approval and unchanged Git state for local mutations", async () => {
    const f = fixture(), path = f.current().files[0]!.name;
    let rows: [string, number, number, number][] = [[path, 1, 2, 1]];
    const mutations: string[] = [];
    f.host.git = async operation => {
      if (operation === "gitStatus") return { branch: "main", rows, gitRevision: 1 };
      mutations.push(operation);
      return { paths: [path] };
    };
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    const stage = await workspace.invoke("propose_git_change", { operation: "stage", paths: [path] }) as { proposalId: string };
    await expect(workspace.invoke("apply_git_change", { proposalId: stage.proposalId })).rejects.toThrow("approval");
    workspace.approve(stage.proposalId);
    await workspace.invoke("apply_git_change", { proposalId: stage.proposalId });
    expect(mutations).toEqual(["gitStage"]);
    rows = [[path, 1, 2, 2]];
    const commit = await workspace.invoke("propose_git_change", { operation: "commit", paths: [path], message: "Fix source", name: "Developer", email: "dev@example.com" }) as { proposalId: string };
    workspace.approve(commit.proposalId);
    rows = [[path, 1, 2, 1]];
    await expect(workspace.invoke("apply_git_change", { proposalId: commit.proposalId })).rejects.toThrow("status changed");
    await expect(workspace.invoke("propose_git_change", { operation: "commit", paths: [path], message: "Fix", name: "Developer", email: "dev@example.com" })).rejects.toThrow("staged");
    expect(mutations).toEqual(["gitStage"]);
    await expect(new RuniumMcpWorkspace(f.host, f.current().id, "edit", f.valid).invoke("propose_git_change", { operation: "stage", paths: [path] })).rejects.toThrow("Permission");
  });

  it("limits literal source search to the first 500 matching lines in file order", async () => {
    const f = fixture();
    const [first, second] = f.current().files;
    first!.content = Array.from({ length: 499 }, () => "needle needle").join("\n");
    second!.content = "other\nneedle\nneedle";
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    const result = await workspace.invoke("search_files", { query: "needle" }) as { matches: { path: string; line: number }[] };
    expect(result.matches).toHaveLength(500);
    expect(result.matches[0]).toEqual({ path: first!.name, line: 1 });
    expect(result.matches[498]).toEqual({ path: first!.name, line: 499 });
    expect(result.matches[499]).toEqual({ path: second!.name, line: 2 });
    await expect(workspace.invoke("search_files", { query: "missing text" })).resolves.toEqual({ matches: [] });
  });

  it("reads bounded ranges from one lazy file without hydrating the project", async () => {
    const f = fixture();
    const file = f.current().files[0]!;
    const content = "one\ntwo\nthree\nfour";
    file.content = "";
    file.unloaded = true;
    f.host.ensureProject = vi.fn(async () => { throw new Error("Unexpected full hydration"); });
    f.host.readFile = vi.fn(async id => { expect(id).toBe(file.id); return content; });
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    await expect(workspace.invoke("read_file", { path: file.name, startLine: 2, endLine: 3 }))
      .resolves.toMatchObject({ content: "two\nthree", startLine: 2, endLine: 3, totalLines: 4, truncated: false, contentId: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(f.host.ensureProject).not.toHaveBeenCalled();
    expect(file.unloaded).toBe(true);
    await expect(workspace.invoke("read_file", { path: file.name, startLine: 4, endLine: 2 })).rejects.toThrow("Select");
    await expect(workspace.invoke("read_file", { path: file.name, startLine: 1, endLine: 201 })).rejects.toThrow("Select");
    f.host.readFile = async () => { f.revoke(); return content; };
    await expect(workspace.invoke("read_file", { path: file.name, startLine: 1 })).rejects.toThrow("unavailable");
  });

  it("does not expose protected contents through ranged reads", async () => {
    const f = fixture(), file = f.current().files[0]!;
    file.content = "sk-" + "a".repeat(30);
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    await expect(workspace.invoke("read_file", { path: file.name, startLine: 1 })).rejects.toThrow("Safe source");
  });

  it("reads a detached snapshot without hydrating the editor and preserves lazy files on edits", async () => {
    const f = fixture();
    const full = structuredClone(f.current());
    const file = f.current().files[0]!;
    file.content = "";
    file.unloaded = true;
    f.host.ensureProject = async () => full;
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "edit", f.valid);
    await expect(workspace.invoke("read_file", { path: file.name })).resolves.toMatchObject({ content: full.files[0]!.content });
    expect(f.current().files[0]?.unloaded).toBe(true);
    const next = { ...full, files: full.files.map((item, index) => index === 1 ? { ...item, content: "edited" } : item) };
    const retained = retainUnloadedAgentFiles(f.current(), full, next);
    expect(retained.files[0]).toMatchObject({ content: "", unloaded: true });
    expect(retained.files[1]?.content).toBe("edited");
  });

  it("rejects a detached snapshot when permission or workspace changes during loading", async () => {
    const f = fixture(), full = structuredClone(f.current());
    f.current().files[0]!.content = "";
    f.current().files[0]!.unloaded = true;
    f.host.ensureProject = async () => { f.revoke(); return full; };
    const workspace = new RuniumMcpWorkspace(f.host, full.id, "read", f.valid);
    await expect(workspace.invoke("list_files", {})).rejects.toThrow("unavailable");
    const g = fixture(), original = structuredClone(g.current());
    g.current().files[0]!.unloaded = true;
    g.host.ensureProject = async () => { g.current().name = "Changed"; return original; };
    await expect(new RuniumMcpWorkspace(g.host, original.id, "read", g.valid).invoke("list_files", {})).rejects.toThrow("changed");
  });
  it("gates shared development tasks and scopes architecture to the project", async () => {
    const f = fixture();
    const reader = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    expect(await reader.invoke("list_development_tasks", {})).toMatchObject({ tasks: expect.any(Array) });
    await expect(reader.invoke("run_development_task", { id: "browser:diagnostics" })).rejects.toThrow("Permission");
    f.host.architecture = async (_files, path) => ({
      file: path, dependencies: [], dependents: [], cycles: [], filesAnalyzed: 1, truncated: false,
    });
    const path = f.current().files[0]!.name;
    await expect(reader.invoke("inspect_source_architecture", { path })).resolves.toMatchObject({
      projectId: f.current().id, file: path, revision: expect.any(String),
    });
    await expect(reader.invoke("inspect_source_architecture", { path: "../outside" })).rejects.toThrow();
    reader.close();
  });
  it("exports only requested safe source files in a bounded ZIP", async () => {
    const f = fixture(), workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    const file = f.current().files[0]!;
    const result = await workspace.invoke("export_files", { paths: [file.name] }) as { archiveBase64: string };
    const archive = unzipSync(Uint8Array.from(atob(result.archiveBase64), c => c.charCodeAt(0)));
    expect(strFromU8(archive[file.name]!)).toBe(file.content);
    await expect(workspace.invoke("export_files", { paths: [".env"] })).rejects.toThrow();
    await expect(workspace.invoke("export_files", { paths: [file.name, file.name] })).rejects.toThrow("Duplicate");
  });
  it("exports only selected bodies from a large lazy project and returns byte provenance", async () => {
    const f = fixture(), project = f.current();
    const original = "\uFEFFconst greeting = 'café 🐈';\r\n";
    const selected = project.files[0]!;
    selected.content = ""; selected.unloaded = true;
    project.files.push(...Array.from({ length: 3000 }, (_, index) => ({
      id: `lazy-${index}`, name: `src/module-${index}.ts`, lang: "js" as const, content: "", unloaded: true as const,
    })));
    project.sourceScope = { repository: "example/large", branch: "main", sha: "a".repeat(40), prefixes: ["src"] };
    f.host.ensureProject = vi.fn(async () => { throw new Error("Unexpected full hydration"); });
    f.host.readFile = vi.fn(async id => { expect(id).toBe(selected.id); return original; });
    const workspace = new RuniumMcpWorkspace(f.host, project.id, "read", f.valid);
    const result = await workspace.invoke("export_files", { paths: [selected.name] }) as {
      archiveBase64: string; archiveSha256: string; files: { path: string; bytes: number; sha256: string }[]; sourceScope: typeof project.sourceScope;
    };
    const bytes = Uint8Array.from(atob(result.archiveBase64), c => c.charCodeAt(0));
    const archive = unzipSync(bytes), fileBytes = archive[selected.name]!;
    expect(Object.keys(archive)).toEqual([selected.name]);
    expect(fileBytes).toEqual(new TextEncoder().encode(original));
    expect(result.files).toEqual([{ path: selected.name, bytes: fileBytes.length, sha256: await studioSha256Hex(fileBytes) }]);
    expect(result.archiveSha256).toBe(await studioSha256Hex(bytes));
    expect(result.sourceScope).toEqual(project.sourceScope);
    expect(f.host.ensureProject).not.toHaveBeenCalled();
    expect(f.host.readFile).toHaveBeenCalledTimes(1);
    expect(selected.unloaded).toBe(true);
    expect(project.files.at(-1)?.unloaded).toBe(true);
    workspace.close();
  });

  it("rejects protected lazy exports, revocation and concurrent changes without returning a ZIP", async () => {
    const f = fixture(), selected = f.current().files[0]!;
    selected.unloaded = true; selected.content = "";
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    f.host.ensureProject = vi.fn(async () => { throw new Error("Unexpected full hydration"); });
    f.host.readFile = vi.fn(async () => "sk-" + "a".repeat(30));
    await expect(workspace.invoke("export_files", { paths: [selected.name] })).rejects.toThrow("Safe source");
    await expect(workspace.invoke("export_files", { paths: [selected.name, "../outside"] })).rejects.toThrow("path");
    expect(f.host.readFile).toHaveBeenCalledTimes(1);
    f.host.readFile = async () => { f.current().name = "Concurrent edit"; return "old body"; };
    await expect(workspace.invoke("export_files", { paths: [selected.name] })).rejects.toThrow("changed");
    f.host.readFile = async () => { f.revoke(); return "old body"; };
    await expect(workspace.invoke("export_files", { paths: [selected.name] })).rejects.toThrow("unavailable");
    expect(f.host.ensureProject).not.toHaveBeenCalled();
    workspace.close();
  });

  it("keeps the selected export byte cap and older host fallback", async () => {
    const f = fixture(), project = f.current();
    const first = project.files[0]!, second = project.files[1]!;
    first.content = "a".repeat(70 * 1024); second.content = "b".repeat(70 * 1024);
    const workspace = new RuniumMcpWorkspace(f.host, project.id, "read", f.valid);
    await expect(workspace.invoke("export_files", { paths: [first.name, second.name] })).rejects.toThrow("128 KiB");
    first.content = "original";
    const complete = structuredClone(project);
    first.content = ""; first.unloaded = true;
    f.host.ensureProject = vi.fn(async () => complete);
    const result = await workspace.invoke("export_files", { paths: [first.name] }) as { archiveBase64: string };
    expect(strFromU8(unzipSync(Uint8Array.from(atob(result.archiveBase64), c => c.charCodeAt(0)))[first.name]!)).toBe("original");
    expect(f.host.ensureProject).toHaveBeenCalledOnce();
    workspace.close();
  });

  it("gates workflow execution and exposes project definitions", async () => {
    const f = fixture();
    const reader = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    expect(await reader.invoke("list_workflows", {})).toMatchObject({ names: ["Run application", "Validate application"] });
    await expect(reader.invoke("run_workflow", { name: "Run application" })).rejects.toThrow("Permission");
    const developer = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    await expect(developer.invoke("get_workflow", { name: "Validate application" })).resolves.toMatchObject({ steps: [{ type: "diagnostics" }, { type: "build" }, { type: "test" }] });
    await expect(developer.invoke("run_workflow", { name: "Missing" })).rejects.toThrow("not found");
    developer.close();
  });
  it("creates nested parent directories atomically with a file proposal", async () => {
    const f = fixture();
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "edit", f.valid);
    const revision = await studioProjectRevisionId(f.current());
    const proposal = await workspace.invoke("create_file", { revision, path: "src/components/Card.tsx", content: "export const Card = 1;" }) as { proposalId: string };
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files.some(file => file.name === "src/components/Card.tsx")).toBe(true);
  });
  it("limits preview inspection to development sessions", async () => {
    const f = fixture();
    const reader = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    await expect(reader.invoke("inspect_preview", { selector: "main" })).rejects.toThrow("Permission");
    const developer = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    await expect(developer.invoke("inspect_preview", { selector: "main" })).resolves.toEqual({ selector: "main" });
    await expect(developer.invoke("inspect_preview", { selector: "x".repeat(129) })).rejects.toThrow();
  });
  it("enforces read permissions and rejects protected paths", async () => {
    const f = fixture(), workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    await expect(workspace.invoke("read_file", { path: "../outside" })).rejects.toThrow();
    await expect(workspace.invoke("read_file", { path: ".env" })).rejects.toThrow();
    await expect(workspace.invoke("build_project", {})).rejects.toThrow("Permission");
    f.revoke();
    await expect(workspace.invoke("list_files", {})).rejects.toThrow("unavailable");
  });
  it("requires approval and rejects stale revisions", async () => {
    const f = fixture(), workspace = new RuniumMcpWorkspace(f.host, f.current().id, "review", f.valid);
    const revision = await studioProjectRevisionId(f.current());
    const p = await workspace.invoke("propose_file_changes", { revision, changes: [{ path: "new.js", content: "export const n = 1;" }] }) as { proposalId: string };
    await expect(workspace.invoke("apply_file_changes", { proposalId: p.proposalId })).rejects.toThrow("approval");
    workspace.approve(p.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: p.proposalId });
    expect(f.current().files.some(file => file.name === "new.js")).toBe(true);
    await expect(workspace.invoke("propose_file_changes", { revision, changes: [{ path: "other.js", content: "x" }] })).rejects.toThrow("conflict");
  });
  it("proposes precise replacements without resending an entire file, preserving review and revision checks", async () => {
    const f = fixture();
    const file = f.current().files[0]!;
    const original = "// preserved header\nconst amount = 1;\n" + "// padding\n".repeat(4000) + "const tail = 3;\n";
    file.content = original;
    const reader = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "review", f.valid);
    const revision = await studioProjectRevisionId(f.current());
    const args = { revision, replacements: [{ path: file.name, oldText: "const amount = 1;", newText: "const amount = 2;" }] };
    await expect(reader.invoke("propose_text_replacements", args)).rejects.toThrow("Permission");
    const proposal = await workspace.invoke("propose_text_replacements", args) as { proposalId: string; approvalRequired: boolean };
    expect(proposal.approvalRequired).toBe(true);
    expect(f.current().files[0]!.content).toBe(original);
    await expect(workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId })).rejects.toThrow("approval");
    workspace.approve(proposal.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files[0]!.content).toBe(original.replace("const amount = 1;", "const amount = 2;"));
    await expect(workspace.invoke("propose_text_replacements", args)).rejects.toThrow("conflict");
    reader.close(); workspace.close();
  });

  it("rejects missing, ambiguous and unsafe exact replacements without applying partial edits", async () => {
    const f = fixture(), file = f.current().files[0]!;
    file.content = "one one\nunique\n";
    const original = file.content;
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    const revision = await studioProjectRevisionId(f.current());
    const replace = (oldText: string, newText: string, path = file.name) => ({ path, oldText, newText });
    for (const replacements of [[replace("unique", "changed"), replace("one", "two")], [replace("missing", "new")], [replace("unique", "x", ".env")], [replace("unique", "sk-" + "a".repeat(30))], [replace("unique", "unique")]]) {
      await expect(workspace.invoke("propose_text_replacements", { revision, replacements })).rejects.toThrow();
      expect(f.current().files[0]!.content).toBe(original);
    }
    expect(workspace.pending()).toEqual([]);
    const proposal = await workspace.invoke("propose_text_replacements", { revision, replacements: [replace("unique", "changed"), replace("one one", "two")] }) as { proposalId: string };
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files[0]!.content).toBe("two\nchanged\n");
    workspace.close();
  });

  it("requires approval for structural changes", async () => {
    const f = fixture(), workspace = new RuniumMcpWorkspace(f.host, f.current().id, "edit", f.valid);
    const revision = () => studioProjectRevisionId(f.current());
    let proposal = await workspace.invoke("create_file", { revision: await revision(), path: "new.js", content: "export const n = 1;" }) as { proposalId: string };
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    proposal = await workspace.invoke("rename_file", { revision: await revision(), path: "new.js", destination: "renamed.js" }) as { proposalId: string };
    await expect(workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId })).rejects.toThrow("approval");
    workspace.approve(proposal.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    proposal = await workspace.invoke("delete_file", { revision: await revision(), path: "renamed.js" }) as { proposalId: string };
    workspace.approve(proposal.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: proposal.proposalId });
    expect(f.current().files.some(file => file.name === "renamed.js")).toBe(false);
  });
  it("cancels running operations on request and disconnect", async () => {
    const f = fixture();
    f.host.python = async (_project, _path, _test, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("Cancelled")), { once: true });
    });
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    const revision = await studioProjectRevisionId(f.current());
    const p = await workspace.invoke("propose_file_changes", { revision, changes: [{ path: "main.py", content: "print(1)" }] }) as { proposalId: string };
    await workspace.invoke("apply_file_changes", { proposalId: p.proposalId });
    const id = crypto.randomUUID();
    const running = workspace.invoke("run_python", { path: "main.py" }, id);
    const rejected = expect(running).rejects.toThrow("Cancelled");
    await workspace.invoke("cancel_execution", { id });
    await rejected;
  });
  it("requires approval for restoration even in development mode", async () => {
    const f = fixture(); f.snapshots.set("saved", structuredClone(f.current()));
    const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
    const p = await workspace.invoke("restore_checkpoint", { id: "saved", revision: await studioProjectRevisionId(f.current()) }) as { proposalId: string };
    await expect(workspace.invoke("apply_file_changes", { proposalId: p.proposalId })).rejects.toThrow("approval");
    workspace.approve(p.proposalId);
    await workspace.invoke("apply_file_changes", { proposalId: p.proposalId });
  });
});

it("exposes coordination_list_tasks through the paired workspace", async () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
  });
  const f = fixture();
  const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
  const listed = await workspace.invoke("coordination_list_tasks", {}) as { tasks: unknown[]; claimingGuarantee: string };
  expect(Array.isArray(listed.tasks)).toBe(true);
  expect(listed.claimingGuarantee).toBe("serialized_local");
  workspace.close();
});

it("reports actual paired permissions and browser test conventions", async () => {
  const f = fixture();
  const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "read", f.valid);
  const capabilities = await workspace.invoke("get_runtime_capabilities", {});
  expect(capabilities).toMatchObject({ runtime: "browser", mode: "read", previewInspection: false,
    testConventions: { registration: expect.arrayContaining(["test(name, callback)"]) } });
  expect((capabilities as { allowedTools: string[] }).allowedTools).not.toContain("run_tests");
  await expect(workspace.invoke("run_tests", { path: "example.test.ts" })).rejects.toThrow("Permission");
  workspace.close();
});

it("accepts equivalent project snapshots while rejecting changed revisions", async () => {
  const f = fixture();
  f.host.project = () => structuredClone(f.current());
  const workspace = new RuniumMcpWorkspace(f.host, f.current().id, "development", f.valid);
  const revision = await studioProjectRevisionId(f.current());
  await expect(workspace.invoke("propose_file_changes", {
    revision, changes: [{ path: "index.html", content: "<h1>Updated</h1>" }],
  })).resolves.toMatchObject({ approvalRequired: false });
  await expect(workspace.invoke("propose_file_changes", {
    revision: "0".repeat(64), changes: [{ path: "index.html", content: "<h1>Updated</h1>" }],
  })).rejects.toThrow("Revision conflict");
  workspace.close();
});
