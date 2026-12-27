import { applyLanguageFileDelta, type LanguageFileDelta } from "./codeStudioLanguageSync";
import * as ts from "typescript";
import { createCodeStudioTypeScriptService, type TypeScriptProjectFile, type StudioLanguageQuery } from "./codeStudioTypeScriptService";
import { lintTypeScriptProject } from "../../compiler/typeScriptLint";
import { scanStudioImports } from "../../runtime/codeStudioImportScanner";

type Request = { id: number; action: "analyze" | "definition" | "intelligence" | "lint" | "imports" | "architecture"; kind?: StudioLanguageQuery; sync: LanguageFileDelta; librariesUrl?: string; fileName?: string; offset?: number; completionIndex?: number; symbolQuery?: string; packages?: string[] };
let servicePromise: Promise<ReturnType<typeof createCodeStudioTypeScriptService>> | undefined;
let initializedUrl = "";
let files: TypeScriptProjectFile[] = [];
let updatedFiles: TypeScriptProjectFile[] | undefined;
let queue = Promise.resolve();

async function getService(librariesUrl: string) {
  if (servicePromise && initializedUrl === librariesUrl) return servicePromise;
  initializedUrl = librariesUrl;
  updatedFiles = undefined;
  servicePromise = (async () => {
    const response = await fetch(librariesUrl);
    if (!response.ok) throw new Error(`Could not load TypeScript standard libraries (${response.status}).`);
    const payload = await response.json() as { version?: string; libraries?: Record<string, string> };
    if (payload.version !== ts.version || !payload.libraries || !payload.libraries["lib.es2022.full.d.ts"]) throw new Error("The TypeScript standard libraries do not match the compiler version.");
    return createCodeStudioTypeScriptService(ts, payload.libraries);
  })().catch(error => { servicePromise = undefined; throw error; });
  return servicePromise;
}

self.addEventListener("message", (event: MessageEvent<Request>) => {
  const request = event.data;
  files = applyLanguageFileDelta(files, request.sync);
  const snapshot = files;
  // Keep requests ordered while the standard libraries are loading.
  queue = queue.then(async () => {
    if (request.action === "lint") {
      self.postMessage({ id: request.id, result: lintTypeScriptProject(ts, snapshot) });
      return;
    }
    if (request.action === "imports") {
      self.postMessage({ id: request.id, result: scanStudioImports(ts, snapshot, request.packages ?? []) });
      return;
    }
    if (!request.librariesUrl) throw new Error("TypeScript worker request requires a standard-library URL.");
    const service = await getService(request.librariesUrl);
    if (updatedFiles !== snapshot) {
      service.update(snapshot);
      updatedFiles = snapshot;
    }
    const result = request.action === "architecture" ? service.architecture(request.fileName ?? "") : request.action === "analyze"
      ? service.diagnostics()
      : request.action === "intelligence"
        ? service.intelligence(request.kind ?? "hover", request.fileName ?? "", request.offset ?? 0, request.completionIndex, request.symbolQuery)
        : service.definition(request.fileName ?? "", request.offset ?? 0);
    self.postMessage({ id: request.id, result });
  }).catch((error: unknown) => {
    self.postMessage({ id: request.id, error: error instanceof Error ? error.message : "TypeScript language service failed." });
  });
});
