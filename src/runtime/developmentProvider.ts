import { isSensitiveConfigPath } from "./codeStudioImportPolicy";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type DevelopmentCapabilities = {
  workspace: boolean; dependencyInstall: boolean; processes: boolean; preview: boolean; cancellation: boolean;
};
export type DevelopmentStatus = "browser" | "setup" | "authorized" | "ready" | "running" | "failed" | "stopped";
export type DevelopmentOperation = "install" | "server" | "dev" | "test" | "build";
export type NativeOperation = DevelopmentOperation;
export type OperationEvent = { id: string; state: "running" | "exited" | "failed" | "stopped"; output: string; exitCode?: number; preview?: string };
export type WorkspaceFile = { name: string; content: string };
export type NativeWorkspace = { id: string; projectId: string; revision: string };
export interface DevelopmentProvider {
  capabilities(): DevelopmentCapabilities;
  status(): Promise<DevelopmentStatus>;
}
export const browserDevelopmentProvider: DevelopmentProvider = {
  capabilities: () => ({ workspace: true, dependencyInstall: false, processes: false, preview: true, cancellation: true }),
  status: async () => "browser",
};
export const nativeExperimentEnabled = () => import.meta.env.DEV &&
  import.meta.env.VITE_NATIVE_RUNTIME_EXPERIMENT === "true" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);
export const projectWorkspaceFiles = (project: SandboxProject): WorkspaceFile[] =>
  project.files.map(({ name, content }) => ({ name, content }));
export const excludedNativePath = (name: string) => !name || name.length > 240 || isSensitiveConfigPath(name) || /[\\\0:]/.test(name) ||
  name.split("/").some(p => !p || p === "." || p === ".." || p.startsWith(".runium-") || /^\.env(?:\.|$)/i.test(p) ||
    [".git", "node_modules", "dist", "coverage", ".vite", ".runium-data", ".runium-recovery", ".npmrc", ".pnpmfile.cjs", ".npm-extension.cjs", ".npm-extension.mjs"].includes(p.toLowerCase()));
export const nativeFiles = (p: SandboxProject): WorkspaceFile[] => p.files.filter(f => !excludedNativePath(f.name)).map(({ name, content }) => ({ name, content }));

/** Authorized capabilities are optional. Browser compilation remains a separate provider. */
export type DevelopmentErrorCode = "unsupported" | "unauthorized" | "conflict" | "disconnected" | "timeout" | "resource-limit" | "unknown";
export class DevelopmentError extends Error {
  constructor(public readonly code: DevelopmentErrorCode, message: string, public readonly requestId?: string) { super(message); this.name = "DevelopmentError"; }
}
export type DevelopmentProcess = {
  id: string; kind: NativeOperation; state: "running" | "exited" | "failed" | "stopped";
  output: string; stdout: string; stderr: string; started: number; finished?: number; exitCode?: number | null;
  signal?: string | null; reason?: string; preview?: string; ready?: boolean;
};
export type WorkspaceInspection = { scripts: Partial<Record<NativeOperation, string>>; manager: "npm" | "pnpm" | null; revision: string; packageRevision?: string; installed: boolean };
export type WorkspacePlan = { conflicts: string[]; writes: string[]; deletes: string[]; incoming: string[]; revision: string; incomingFiles: WorkspaceFile[] };
export type RuntimeTool = { name: string; available: boolean; version: string | null };
export type DevelopmentSession = { workspace: boolean; mode?: "checkout" | "copy"; location?: string; nativeChanged: boolean; watchUnavailable: boolean; recoveries: string[]; operations: DevelopmentProcess[] };
export type RecoveryPlan = { revision: string; conflicts: string[]; files: string[] };
export interface WorkspaceOperations {
  materialize(files: WorkspaceFile[]): Promise<{ location: string }>;
  inspect(): Promise<WorkspaceInspection>;
  plan(files: WorkspaceFile[]): Promise<WorkspacePlan>;
  sync(files: WorkspaceFile[], revision: string, choices: Record<string, string>): Promise<{ files: WorkspaceFile[]; recovery: string }>;
  recoveryPlan(id: string): Promise<RecoveryPlan>;
  recover(id: string, revision: string): Promise<unknown>;
}
export interface ProcessOperations {
  start(kind: NativeOperation, inspection: WorkspaceInspection, requestId?: string): Promise<{ id: string }>;
  getOperation(id: string): Promise<DevelopmentProcess | undefined>;
  stop(id: string): Promise<unknown>;
}
export interface AuthorizedDevelopmentProvider extends DevelopmentProvider, WorkspaceOperations, ProcessOperations {
  sessionStatus(): Promise<DevelopmentSession>;
  tools(): Promise<{ tools: RuntimeTool[] }>;
  checkouts?(): Promise<{ checkouts: { id: string; label: string }[] }>;
  checkoutManifest?(id: string): Promise<{ entries: { name: string; bytes: number }[]; total: number }>;
  checkout?(id: string): Promise<{ workspace: boolean; checkout: boolean; revision: string; location: string }>;
  disconnect(): Promise<void>;
}

/** Reject late observations from an older poll or stream delivery. */
export function acceptObservation<T>(previous: { sequence: number; value: T } | undefined, next: { sequence: number; value: T }) {
  return previous && previous.sequence >= next.sequence ? previous : next;
}
