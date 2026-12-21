import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

/** Stable hash for one authored local project state, shared by history and build records. */
export function studioProjectRevisionPayload(project: SandboxProject): string {
  const {
    preparationTrace: _preparationTrace,
    authoredSourceId: _authoredSourceId,
    sourceMapBase64: _sourceMapBase64,
    compiledDocumentModules: _compiledDocumentModules,
    inlineDocumentSources: _inlineDocumentSources,
    classicDocumentScripts: _classicDocumentScripts,
    ...authored
  } = project;
  return JSON.stringify(authored);
}

export async function studioSha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function studioProjectRevisionId(project: SandboxProject): Promise<string> {
  return studioSha256Hex(new TextEncoder().encode(studioProjectRevisionPayload(project)));
}
