import { callMcpTool, getTools } from "./runiumMcpTools";

// Grants are tab-local and bind the exact connection, tool and schema. Server
// annotations are hints; the user must explicitly trust each tool.
const grants = new Map<string, string>();
const key = (project: string, connection: string, tool: string) => JSON.stringify([project, connection, tool]);
const fingerprint = (tool: { inputSchema: unknown; annotations?: unknown }) => JSON.stringify([tool.inputSchema, tool.annotations]);
export function canTrustMcpTool(project: string, id: string, name: string) {
  const tool = getTools().find(c => c.projectId === project && c.id === id && c.healthy)?.tools.find(t => t.name === name);
  return !!tool && tool.annotations?.readOnlyHint === true && tool.annotations.destructiveHint !== true;
}
export function isMcpToolTrusted(project: string, id: string, name: string) {
  const tool = getTools().find(c => c.projectId === project && c.id === id && c.healthy)?.tools.find(t => t.name === name);
  return !!tool && canTrustMcpTool(project, id, name) && grants.get(key(project, id, name)) === fingerprint(tool);
}
export function trustMcpTool(project: string, id: string, name: string, trusted: boolean) {
  const grant = key(project, id, name);
  if (!trusted) { grants.delete(grant); return; }
  const tool = getTools().find(c => c.projectId === project && c.id === id)?.tools.find(t => t.name === name);
  if (!tool || !canTrustMcpTool(project, id, name)) throw new Error("Only reported read-only tools can be trusted.");
  grants.set(grant, fingerprint(tool));
}
export function trustedMcpDescriptors(project: string, signal: AbortSignal) {
  return getTools().filter(c => c.projectId === project && c.healthy).flatMap(connection =>
    connection.tools.flatMap((tool, index) => {
      if (!isMcpToolTrusted(project, connection.id, tool.name)) return [];
      const schemaFingerprint = fingerprint(tool);
      const id = "mcp_" + connection.id.replace(/[^a-zA-Z0-9]/g, "") + "_" + index;
      return [{ id, description: "Trusted MCP tool " + connection.name + " / " + tool.name + ". " + (tool.description ?? "").slice(0, 500),
        inputSchema: tool.inputSchema,
        execute: async (args: Record<string, unknown>) => {
          const current = getTools().find(c => c.projectId === project && c.id === connection.id)?.tools.find(t => t.name === tool.name);
          if (!current || fingerprint(current) !== schemaFingerprint || signal.aborted || !isMcpToolTrusted(project, connection.id, tool.name)) throw new Error("MCP trust was revoked.");
          const { Validator } = await import("@cfworker/json-schema");
          const validate = new Validator(tool.inputSchema as never, "2020-12", true);
          if (!validate.validate(args).valid) throw new Error("Invalid MCP tool arguments.");
          const result = await callMcpTool(connection.id, tool.name, args, signal);
          const after = getTools().find(c => c.projectId === project && c.id === connection.id)?.tools.find(t => t.name === tool.name);
          if (!after || fingerprint(after) !== schemaFingerprint || signal.aborted || !isMcpToolTrusted(project, connection.id, tool.name)) throw new Error("MCP trust was revoked.");
          let redacted = result;
          try {
            const clean = (value: unknown): unknown => {
              if (Array.isArray(value)) return value.map(clean);
              if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) =>
                [key, /^(?:authorization|api[_-]?key|password|token|secret|access[_-]?token)$/i.test(key) ? "[REDACTED]" : clean(item)]));
              return value;
            };
            redacted = JSON.stringify(clean(JSON.parse(result)));
          } catch { /* Truncated or plain text output is filtered below. */ }
          return redacted.replace(/\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{30,}|gh[pousr]_[A-Za-z0-9_]{20,}|Bearer\s+[A-Za-z0-9._~+/-]{12,})/gi, "[REDACTED]");
        },
      }];
    }));
}
