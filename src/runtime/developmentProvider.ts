import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

export type DevelopmentCapabilities = {
  workspace: boolean; dependencyInstall: boolean; processes: boolean; preview: boolean; cancellation: boolean;
};
export type DevelopmentStatus = "browser" | "setup" | "authorized" | "ready" | "running" | "failed" | "stopped";
export type NativeOperation = "install" | "server" | "dev" | "test" | "build";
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
export const excludedNativePath = (name: string) => !name || name.length > 240 || /[\\\0:]/.test(name) ||
  name.split("/").some(p => !p || p === "." || p === ".." || /^\.env(?:\.|$)/i.test(p) ||
    [".git", "node_modules", "dist", "coverage", ".vite", ".runium-data", ".runium-recovery", ".npmrc", ".pnpmfile.cjs", ".npm-extension.cjs", ".npm-extension.mjs"].includes(p.toLowerCase()));
export const nativeFiles = (p: SandboxProject): WorkspaceFile[] => p.files.filter(f => !excludedNativePath(f.name)).map(({ name, content }) => ({ name, content }));
