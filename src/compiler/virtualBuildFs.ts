import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export interface BuildArtifact {
  path: string;
  kind: "html" | "css" | "js" | "sourcemap" | "manifest" | "asset";
  content: string;
  sourceFile?: string;
  processors: string[];
  bytes: number;
}

export class VirtualBuildFs {
  private readonly sources = new Map<string, string>();
  private readonly artifacts = new Map<string, BuildArtifact>();

  constructor(project: SandboxProject) {
    for (const file of project.files) {
      this.sources.set(file.name, file.content);
    }
  }

  getSource(path: string): string | undefined {
    return this.sources.get(path);
  }

  listSources(): string[] {
    return [...this.sources.keys()];
  }

  writeArtifact(artifact: Omit<BuildArtifact, "bytes">): void {
    const bytes = new TextEncoder().encode(artifact.content).byteLength;
    this.artifacts.set(artifact.path, { ...artifact, bytes });
  }

  getArtifact(path: string): BuildArtifact | undefined {
    return this.artifacts.get(path);
  }

  listArtifacts(): BuildArtifact[] {
    return [...this.artifacts.values()];
  }
}

export interface BuildCacheEntry<T> {
  key: string;
  value: T;
  createdAt: number;
}

export class BoundedBuildCache<T> {
  private readonly entries = new Map<string, BuildCacheEntry<T>>();
  constructor(private readonly maxEntries = 64) {}

  get(key: string): T | undefined {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    // Refresh LRU order
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit.value;
  }

  set(key: string, value: T): void {
    if (this.entries.has(key)) this.entries.delete(key);
    this.entries.set(key, { key, value, createdAt: Date.now() });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}
