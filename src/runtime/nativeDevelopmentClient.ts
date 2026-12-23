import type { DevelopmentProvider, DevelopmentStatus, NativeOperation, WorkspaceFile } from "./developmentProvider";

export type NativeProcess = { id: string; kind: NativeOperation; state: "running" | "exited" | "failed" | "stopped"; output: string; stdout: string; stderr: string; started: number; exitCode?: number; preview?: string; ready?: boolean };
export type NativeInspection = { scripts: Partial<Record<NativeOperation, string>>; manager: "npm" | "pnpm" | null; revision: string; packageRevision?: string; installed: boolean };
export type NativePlan = { conflicts: string[]; writes: string[]; deletes: string[]; incoming: string[]; revision: string; incomingFiles: WorkspaceFile[] };
export type ToolInfo = { name: string; available: boolean; version: string | null };

export class NativeDevelopmentClient implements DevelopmentProvider {
  private token = "";
  constructor(readonly projectId: string) {}
  private async request<T>(route: string, data: object = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch("http://127.0.0.1:43129" + route, { method: "POST", credentials: "omit", redirect: "error",
        signal: AbortSignal.timeout(15000), headers: { "content-type": "application/json", ...(this.token ? { authorization: "Bearer " + this.token } : {}) },
        body: JSON.stringify({ ...data, projectId: this.projectId }), keepalive: route === "/disconnect" });
    } catch { throw new Error("Native companion unavailable. Start the private experimental service and allow local network access."); }
    const result = await response.json() as T & { error?: string };
    if (!response.ok) throw new Error(result.error || "Native request failed.");
    return result;
  }
  async pair(code: string) { const r = await this.request<{ token: string; existing: boolean }>("/pair", { code }); this.token = r.token; return r; }
  capabilities() { return { workspace: true, dependencyInstall: true, processes: true, preview: true, cancellation: true }; }
  async status(): Promise<DevelopmentStatus> {
    if (!this.token) return "setup";
    const session = await this.sessionStatus();
    if (!session.workspace) return "authorized";
    if (session.operations.some(p => p.state === "running")) return "running";
    return session.operations.at(-1)?.state === "failed" ? "failed" : "ready";
  }
  sessionStatus() { return this.request<{ workspace: boolean; location?: string; nativeChanged: boolean; watchUnavailable: boolean; operations: NativeProcess[] }>("/status"); }
  tools() { return this.request<{ tools: ToolInfo[] }>("/tools"); }
  materialize(files: WorkspaceFile[]) { return this.request<{ location: string }>("/materialize", { files, consent: true }); }
  inspect() { return this.request<NativeInspection>("/inspect"); }
  plan(files: WorkspaceFile[]) { return this.request<NativePlan>("/sync-plan", { files }); }
  sync(files: WorkspaceFile[], revision: string, choices: Record<string, string>) { return this.request<{ files: WorkspaceFile[]; recovery: string }>("/sync", { files, revision, choices, consent: true }); }
  start(kind: NativeOperation, inspection: NativeInspection) { return this.request<{ id: string }>("/start", { kind, revision: inspection.revision, packageRevision: inspection.packageRevision, consent: true }); }
  stop(id: string) { return this.request("/stop", { id }); }
  async disconnect() { try { if (this.token) await this.request("/disconnect"); } finally { this.token = ""; } }
}
