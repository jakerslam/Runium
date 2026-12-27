import type { TypeScriptProjectFile } from "./codeStudioTypeScriptService";

export type LanguageFileDelta = {
  reset?: boolean;
  upserts?: TypeScriptProjectFile[];
  removed?: string[];
  order?: string[];
};

export function languageFileDelta(
  files: TypeScriptProjectFile[],
  previous: Map<string, TypeScriptProjectFile> | null,
): { delta: LanguageFileDelta; next: Map<string, TypeScriptProjectFile> } {
  const next = new Map(files.map(file => [file.name, file]));
  if (!previous) return { delta: { reset: true, upserts: files, order: [...next.keys()] }, next };
  const upserts = files.filter(file => {
    const old = previous.get(file.name);
    return !old || old.id !== file.id || old.content !== file.content;
  });
  const removed = [...previous.keys()].filter(name => !next.has(name));
  const oldOrder = [...previous.keys()];
  const order = [...next.keys()];
  const reordered = order.length !== oldOrder.length || order.some((name, index) => name !== oldOrder[index]);
  return { delta: { ...(upserts.length ? { upserts } : {}), ...(removed.length ? { removed } : {}), ...(reordered ? { order } : {}) }, next };
}

export function applyLanguageFileDelta(previous: TypeScriptProjectFile[], delta: LanguageFileDelta): TypeScriptProjectFile[] {
  if (!delta.reset && !delta.upserts?.length && !delta.removed?.length && !delta.order) return previous;
  const files = new Map((delta.reset ? [] : previous).map(file => [file.name, file]));
  for (const name of delta.removed ?? []) files.delete(name);
  for (const file of delta.upserts ?? []) files.set(file.name, file);
  return delta.order ? delta.order.flatMap(name => files.has(name) ? [files.get(name)!] : []) : [...files.values()];
}
