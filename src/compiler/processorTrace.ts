export interface ProcessorTrace {
  processor: string;
  version: string;
  sourceFile: string;
  order: number;
  input: { path: string; content: string; truncated: boolean };
  output?: { path: string; content: string; truncated: boolean };
  configuration: Record<string, unknown>;
  durationMs: number;
  status: "executed" | "failed";
  diagnostics: string[];
}

const MAX_INSPECTABLE_CHARS = 128 * 1024;

export function inspectableArtifact(path: string, content: string): ProcessorTrace["input"] {
  return { path, content: content.slice(0, MAX_INSPECTABLE_CHARS), truncated: content.length > MAX_INSPECTABLE_CHARS };
}
