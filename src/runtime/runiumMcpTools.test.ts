import { describe, expect, it } from "vitest";
import { formatMcpResult, parseMcpConfiguration, validateMcpEndpoint } from "./runiumMcpTools";
import { parseGitHubImport } from "./codeStudioGitHub";

describe("connection input boundaries", () => {
  it("redacts escaped credentials in tool responses and marks truncation", () => {
    const canary = 'secret"with\\escapes';
    const result = formatMcpResult({ [canary]: `echo ${canary}` }, canary);
    expect(result).not.toContain(JSON.stringify(canary).slice(1, -1));
    expect(result).toContain("[redacted]");
    expect(formatMcpResult({ text: "x".repeat(25000) })).toContain("[Result truncated]");
  });
  it("accepts public HTTPS MCP endpoints and rejects unsafe addresses", () => {
    expect(validateMcpEndpoint("https://example.com/mcp").href).toBe("https://example.com/mcp");
    for (const url of ["http://example.com", "https://localhost/mcp", "https://127.0.0.1/mcp", "https://[::1]/", "https://user:pass@example.com", "https://example.com/?key=secret", "https://example.local/"])
      expect(() => validateMcpEndpoint(url)).toThrow();
  });
  it("imports only a single credential-free HTTP configuration", () => {
    expect(parseMcpConfiguration('{"mcpServers":{"example":{"url":"https://example.com/mcp","type":"http"}}}')).toBe("https://example.com/mcp");
    for (const config of ['{"mcpServers":{"x":{"command":"npx","args":["x"]}}}', '{"servers":{"x":{"url":"https://example.com","headers":{"Authorization":"secret"}}}}', "invalid"])
      expect(() => parseMcpConfiguration(config)).toThrow();
  });
  it("parses GitHub repository and branch links without accepting other hosts", () => {
    expect(parseGitHubImport("https://github.com/org/repo.git")).toEqual({ repository: "org/repo" });
    expect(parseGitHubImport("https://github.com/org/repo/tree/feature/test")).toEqual({ repository: "org/repo", ref: "feature/test" });
    for (const url of ["https://evil.example/org/repo", "https://github.com/org/..", "https://github.com/org/repo/tree/../test"])
      expect(() => parseGitHubImport(url)).toThrow();
  });
});
