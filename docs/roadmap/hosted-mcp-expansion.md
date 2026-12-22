# Hosted MCP expansion

The local implementation separates the tool registry in `mcp/registry.mjs`, the browser workspace adapter in `src/runtime/runiumMcpWorkspace.ts`, and the stdio/loopback transport in `mcp/companion.mjs`.

A future authenticated MCP HTTP endpoint could reuse tool schemas, capability modes, workspace operations, revision checks, and checkpoint handling. A relay would need explicit browser sessions, identity and project authorization, short-lived credentials, revocation, replay protection, request limits, audit controls, and operational monitoring. The browser would remain the source of truth while connected. Offline editing and durable cloud workspaces would require a separate ownership and synchronization design.

No hosted relay, remote workspace storage, or cloud execution is deployed by this implementation.
