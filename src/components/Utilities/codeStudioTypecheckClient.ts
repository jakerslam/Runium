import { languageFileDelta, type LanguageFileDelta } from "./codeStudioLanguageSync";
import type { TypeScriptDefinition, TypeScriptDiagnostic, TypeScriptProjectFile, StudioLanguageQuery, StudioLanguageResult } from "./codeStudioTypeScriptService";
import type { LintDiagnostic } from "../../compiler/browserLinter";
import type { StudioImportScanResult } from "../../runtime/codeStudioImportScanner";
import type { ArchitectureInspection } from "../../runtime/studioArchitecture";

type Response = { id: number; result?: unknown; error?: string };
type WorkerRequest = { id: number; action: "analyze" | "definition" | "intelligence" | "lint" | "imports" | "architecture"; kind?: StudioLanguageQuery; sync: LanguageFileDelta; librariesUrl?: string; fileName?: string; offset?: number; completionIndex?: number; symbolQuery?: string; packages?: string[] };
type Pending = { resolve: (value: Response) => void; reject: (error: Error) => void };
let worker: Worker | null = null;
let nextRequestId = 0;
let sentFiles: Map<string, TypeScriptProjectFile> | null = null;
const pending = new Map<number, Pending>();

function getWorker() {
  if (worker) return worker;
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
  const workerUrl = `${basePath}/code-studio/typecheck-worker.js`;
  worker = new Worker(new URL(workerUrl, window.location.origin), { name: "lycium-code-studio-typescript" });
  worker.addEventListener("message", (event: MessageEvent<Response>) => {
    const request = pending.get(event.data.id);
    if (!request) return;
    pending.delete(event.data.id);
    if (event.data.error) request.reject(new Error(event.data.error));
    else request.resolve(event.data);
  });
  worker.addEventListener("error", () => {
    for (const request of pending.values()) request.reject(new Error("The TypeScript worker stopped unexpectedly."));
    pending.clear();
    worker?.terminate();
    worker = null;
    sentFiles = null;
  });
  return worker;
}

function request<T>(payload: Omit<WorkerRequest, "id" | "sync"> & { files: TypeScriptProjectFile[] }) {
  const id = ++nextRequestId;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: (response) => resolve(response.result as T), reject });
    try {
      const target = getWorker();
      const { files, ...query } = payload;
      const { delta, next } = languageFileDelta(files, sentFiles);
      target.postMessage({ id, ...query, sync: delta });
      sentFiles = next;
    }
    catch (error) { pending.delete(id); reject(error instanceof Error ? error : new Error("Could not start the TypeScript worker.")); }
  });
}

export function analyzeCodeStudioProject(files: TypeScriptProjectFile[], librariesUrl: string) {
  return request<TypeScriptDiagnostic[]>({ action: "analyze", files, librariesUrl });
}

export function findCodeStudioDefinition(files: TypeScriptProjectFile[], fileName: string, offset: number, librariesUrl: string) {
  return request<TypeScriptDefinition | null>({ action: "definition", files, fileName, offset, librariesUrl });
}

export function queryCodeStudioLanguage(files: TypeScriptProjectFile[], fileName: string, offset: number, kind: StudioLanguageQuery, librariesUrl: string, completionIndex?: number, symbolQuery?: string) {
  return request<StudioLanguageResult>({ action: "intelligence", files, fileName, offset, kind, librariesUrl, completionIndex, symbolQuery });
}

export function lintCodeStudioProject(files: TypeScriptProjectFile[]) {
  return request<LintDiagnostic[]>({ action: "lint", files });
}

export function analyzeStudioImports(files: TypeScriptProjectFile[], packages: string[]) {
  return request<StudioImportScanResult>({ action: "imports", files, packages });
}

export function inspectCodeStudioArchitecture(files: TypeScriptProjectFile[], fileName: string, librariesUrl: string) {
  return request<ArchitectureInspection>({ action: "architecture", files, fileName, librariesUrl });
}
