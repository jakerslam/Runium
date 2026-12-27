# Live incoming MCP verification

The browser connected to the public DeepWiki Streamable HTTP endpoint at
`https://mcp.deepwiki.com/mcp`. The server reported version 4.0.2 and three
tools. Initialization and protocol negotiation were performed by the MCP SDK.
The endpoint required no authentication. No private data or credentials were sent.

The user reviewed the tool call before invoking `read_wiki_structure`.
A lookup of the then-unindexed Runium repository returned a tool error.
The interface now distinguishes that response from a successful result and
allows retrying. A subsequent lookup of the public `facebook/react` repository
returned its documentation structure. Disconnect removed the connection.

This server provides read-only documentation tools, so no write operation was
attempted. Authenticated and write-capable external servers require separately
authorized test credentials and a disposable destination.

To repeat the network-dependent check, set `RUNIUM_LIVE_MCP=1` and run
`pnpm exec playwright test e2e/live-incoming-mcp.spec.ts`. It is skipped in
ordinary CI. The offline connectivity test covers error presentation, redaction,
retry and disconnect on every run. Public service availability and indexing
can change.
