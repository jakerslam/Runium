import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  connections: [] as any[],
  call: vi.fn(async () => '{"token":"canary","value":"ok"}'),
}));
vi.mock("./runiumMcpTools", () => ({ getTools: () => state.connections, callMcpTool: state.call }));
import { canTrustMcpTool, isMcpToolTrusted, trustMcpTool, trustedMcpDescriptors } from "./codeModeMcp";

beforeEach(() => {
  state.connections = [{ id: "connection", projectId: "project", healthy: true, name: "test", tools: [
    { name: "lookup", inputSchema: { type: "object", properties: { n: { type: "number" } }, required: ["n"], additionalProperties: false }, annotations: { readOnlyHint: true } },
    { name: "write", inputSchema: { type: "object" }, annotations: { readOnlyHint: false } },
  ] }];
  trustMcpTool("project", "connection", "lookup", false);
  state.call.mockClear();
});

describe("Code Mode MCP trust", () => {
  it("requires an explicit project and exact tool grant", async () => {
    expect(canTrustMcpTool("project", "connection", "write")).toBe(false);
    expect(trustedMcpDescriptors("project", new AbortController().signal)).toHaveLength(0);
    trustMcpTool("project", "connection", "lookup", true);
    expect(isMcpToolTrusted("other", "connection", "lookup")).toBe(false);
    const [tool] = trustedMcpDescriptors("project", new AbortController().signal);
    await expect(tool!.execute({ n: "bad" })).rejects.toThrow("Invalid");
    expect(await tool!.execute({ n: 1 })).not.toContain("canary");
    expect(state.call).toHaveBeenCalledTimes(1);
    trustMcpTool("project", "connection", "lookup", false);
    await expect(tool!.execute({ n: 1 })).rejects.toThrow("revoked");
  });
  it("invalidates grants when the server changes its schema or becomes unhealthy", async () => {
    trustMcpTool("project", "connection", "lookup", true);
    const [tool] = trustedMcpDescriptors("project", new AbortController().signal);
    state.connections[0].tools[0].inputSchema = { type: "object" };
    expect(isMcpToolTrusted("project", "connection", "lookup")).toBe(false);
    await expect(tool!.execute({ n: 1 })).rejects.toThrow("revoked");
    state.connections[0].healthy = false;
    expect(trustedMcpDescriptors("project", new AbortController().signal)).toHaveLength(0);
  });
});
