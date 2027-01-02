import type { DevelopmentProvider, DevelopmentStatus, NativeOperation, WorkspaceFile } from "./developmentProvider";

export type { DevelopmentProcess as NativeProcess, WorkspaceInspection as NativeInspection, WorkspacePlan as NativePlan, RuntimeTool as ToolInfo } from "./developmentProvider";
import { DevelopmentError, type AuthorizedDevelopmentProvider, type DevelopmentSession, type RecoveryPlan, type DevelopmentProcess as NativeProcess, type WorkspaceInspection as NativeInspection, type WorkspacePlan as NativePlan, type RuntimeTool as ToolInfo } from "./developmentProvider";

export class NativeDevelopmentClient implements AuthorizedDevelopmentProvider {
  private token = "";
  constructor(readonly projectId: string) {}
  private async request<T>(route: string, data: object = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch("http://127.0.0.1:43129" + route, { method: "POST", credentials: "omit", redirect: "error",
        signal: AbortSignal.timeout(route === "/checkout" ? 120000 : 15000), headers: { "content-type": "application/json", ...(this.token ? { authorization: "Bearer " + this.token } : {}) },
        body: JSON.stringify({ ...data, projectId: this.projectId }), keepalive: route === "/disconnect" });
    } catch { throw new DevelopmentError("disconnected", "Native companion unavailable. Check the connection before retrying."); }
    const result = await response.json() as T & { error?: string };
    if (!response.ok) throw new DevelopmentError(response.status === 403 ? "unauthorized" : response.status === 409 ? "conflict" : "unknown", result.error || "Native request failed.");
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
  sessionStatus() { return this.request<DevelopmentSession>("/status"); }
  checkouts() { return this.request<{ checkouts: { id: string; label: string }[] }>("/checkouts"); }
  checkoutManifest(checkoutId: string) { return this.request<{ entries: { name: string; bytes: number }[]; total: number }>("/checkout-manifest", { checkoutId }); }
  checkout(checkoutId: string) { return this.request<{ workspace: boolean; checkout: boolean; revision: string; location: string }>("/checkout", { checkoutId, consent: true }); }
  tools() { return this.request<{ tools: ToolInfo[] }>("/tools"); }
  materialize(files: WorkspaceFile[]) { return this.request<{ location: string }>("/materialize", { files, consent: true }); }
  inspect() { return this.request<NativeInspection>("/inspect"); }
  plan(files: WorkspaceFile[]) { return this.request<NativePlan>("/sync-plan", { files }); }
  sync(files: WorkspaceFile[], revision: string, choices: Record<string, string>) { return this.request<{ files: WorkspaceFile[]; recovery: string }>("/sync", { files, revision, choices, consent: true }); }
  recoveryPlan(id: string) { return this.request<RecoveryPlan>("/recovery-plan", { id }); }
  recover(id: string, revision: string) { return this.request("/recover", { id, revision, consent: true }); }
  async start(kind: NativeOperation, inspection: NativeInspection, requestId: string = crypto.randomUUID()) {
    try { return await this.request<{ id: string }>("/start", { kind, requestId, revision: inspection.revision, packageRevision: inspection.packageRevision, consent: true }); }
    catch (error) {
      if (error instanceof DevelopmentError && error.code === "disconnected")
        throw new DevelopmentError("timeout", "Operation outcome is unknown. Reconnect and inspect request " + requestId + " before retrying.", requestId);
      throw error;
    }
  }
  async getOperation(id: string) { return (await this.sessionStatus()).operations.find(p => p.id === id); }
  stop(id: string) { return this.request("/stop", { id }); }
  async disconnect() { try { if (this.token) await this.request("/disconnect"); } finally { this.token = ""; } }
}
