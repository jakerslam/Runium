import type { McpWorkspaceHost } from "./runiumMcpWorkspace";

export function createVibeCodeMode(host: McpWorkspaceHost, projectId: string, isCurrent: () => boolean) {
  return async (code: string | undefined, signal: AbortSignal, onCall: (name: string, outcome: string) => void) => {
    const { RuniumMcpWorkspace } = await import("./runiumMcpWorkspace");
    const workspace = new RuniumMcpWorkspace(host, projectId, "read", () => !signal.aborted && isCurrent(), onCall);
    workspace.setCodeModeEnabled(true);
    try { return await workspace.invoke("run_code_mode", code === undefined ? {} : { code }); }
    finally { workspace.close(); }
  };
}
