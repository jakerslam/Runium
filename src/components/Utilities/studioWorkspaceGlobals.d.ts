import type { SandboxProject, ConsoleEntry } from "./codePlaygroundHelpers";
import type { AgentReply } from "../../runtime/codeStudioAgent";
import type { CODE_STUDIO_CAPABILITIES } from "./codeStudioCapabilities";
import type { CODE_STUDIO_AGENT_MANIFEST } from "../../runtime/codeStudioAgent";
declare global {
  interface Window {
    lyciumCodeStudio?: {
      getCapabilities: () => typeof CODE_STUDIO_CAPABILITIES;
      getAgentManifest: () => typeof CODE_STUDIO_AGENT_MANIFEST;
      invoke: (operation: string, input: unknown) => Promise<AgentReply>;
      listProjects: () => { id: string; name: string; files: string[] }[];
      getProject: (projectId?: string) => SandboxProject | null;
      readFile: (path: string, projectId?: string) => string | null;
      proposeChanges: (changes: { path: string; content: string }[], projectId?: string) => { queuedForReview: number };
      runPreview: () => { started: boolean };
      inspectPreview: (selector?: string) => Promise<Record<string, unknown>>;
      getConsole: () => ConsoleEntry[];
      getNetworkRequests: () => { method: string; url: string; status?: number; durationMs: number; contentType?: string; error?: string; time: string }[];
      createLectureDemo: (projectId?: string, title?: string) => Promise<{ artifactId: string; title: string; stages: number }>;
    };
  }
}
export {};
