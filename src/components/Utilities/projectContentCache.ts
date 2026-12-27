/** A revision-scoped cache of clean file bodies. Dirty bodies belong to the editor. */
export class ProjectContentCache {
  private entries = new Map<string, { content: string; bytes: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes = 16 * 1024 * 1024) {}

  private key(projectId: string, revision: number, fileId: string) {
    return JSON.stringify([projectId, revision, fileId]);
  }

  get(projectId: string, revision: number, fileId: string): string | undefined {
    const key = this.key(projectId, revision, fileId);
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.content;
  }

  set(projectId: string, revision: number, fileId: string, content: string) {
    const key = this.key(projectId, revision, fileId);
    const previous = this.entries.get(key);
    if (previous) { this.bytes -= previous.bytes; this.entries.delete(key); }
    // Conservative UTF-16 size estimate, including empty entries.
    const bytes = Math.max(1, content.length * 2);
    if (bytes > this.maxBytes) return;
    this.entries.set(key, { content, bytes });
    this.bytes += bytes;
    while (this.bytes > this.maxBytes) {
      const oldest = this.entries.entries().next().value;
      if (!oldest) break;
      this.entries.delete(oldest[0]);
      this.bytes -= oldest[1].bytes;
    }
  }

  invalidateProject(projectId: string) {
    for (const [key, entry] of this.entries) {
      if ((JSON.parse(key) as [string, number, string])[0] !== projectId) continue;
      this.entries.delete(key);
      this.bytes -= entry.bytes;
    }
  }
}

/** Release clean editor bodies while retaining dirty files and visible editors. */
export function trimEditorBodies(
  project: import("./codePlaygroundHelpers").SandboxProject,
  baseline: import("./codePlaygroundHelpers").SandboxProject,
  protectedIds: ReadonlySet<string>,
  maxBytes = 16 * 1024 * 1024,
  maxFiles = 64,
  accessed: ReadonlyMap<string, number> = new Map(),
) {
  const saved = new Map(baseline.files.map(file => [file.id, file]));
  const loaded = project.files.filter(file => !file.unloaded);
  let bytes = loaded.reduce((total, file) => total + Math.max(1, file.content.length * 2), 0);
  let count = loaded.length;
  const evicted = new Set<string>();
  for (const file of loaded.sort((a, b) => (accessed.get(a.id) ?? 0) - (accessed.get(b.id) ?? 0))) {
    if (bytes <= maxBytes && count <= maxFiles) break;
    const previous = saved.get(file.id);
    if (protectedIds.has(file.id) || !previous || previous.unloaded || previous.content !== file.content) continue;
    evicted.add(file.id);
    bytes -= Math.max(1, file.content.length * 2);
    count--;
  }
  if (!evicted.size) return { project, baseline };
  const release = (value: typeof project) => ({ ...value, files: value.files.map(file =>
    evicted.has(file.id) ? { ...file, content: "", unloaded: true as const } : file) });
  return { project: release(project), baseline: release(baseline) };
}
