// Identical deterministic plans are run sequentially, in parallel and in Code Mode.
export const scenarios = [
  ["locate symbol", async (c, f) => (await c.search_files({ query: f.symbol })).matches],
  ["references", async (c, f) => c.query_symbol({ path: f.path, offset: f.offset, kind: "references" })],
  ["interface impact", async (c, f) => {
    const refs = await c.query_symbol({ path: f.path, offset: f.offset, kind: "references" });
    const arch = await c.inspect_source_architecture({ path: f.path });
    return { refs, dependents: arch.dependents, cycles: arch.cycles };
  }],
  ["subsystem", async (c, f) => {
    const [arch, file] = await Promise.all([c.inspect_source_architecture({ path: f.path }), c.read_file({ path: f.path })]);
    return { dependencies: arch.dependencies, length: file.content.length };
  }],
  ["cycles", async (c, f) => (await c.inspect_source_architecture({ path: f.path })).cycles],
  ["diagnostics", async c => c.get_diagnostics({})],
  ["validation discovery", async c => c.list_development_tasks({})],
  ["git changes", async c => Promise.all([c.get_git_status({}), c.get_git_history({})])],
  ["readiness", async c => {
    const [info, tasks, diagnostics, git] = await Promise.all([
      c.get_workspace_info({}), c.list_development_tasks({}), c.get_diagnostics({}), c.get_git_status({})
    ]);
    return { files: info.id, tasks: tasks.tasks.length, diagnostics, branch: git.branch };
  }],
  ["multi-file defect investigation", async (c, f) => {
    const found = await c.search_files({ query: f.symbol });
    const paths = [...new Set(found.matches.map(m => m.path))].slice(0, 3);
    const details = await Promise.all(paths.map(path => c.inspect_source_architecture({ path })));
    return { paths, cycles: details.flatMap(d => d.cycles), dependents: details.map(d => d.dependents.length) };
  }],
];
