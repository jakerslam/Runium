# Local MCP dogfood and architecture assessment

## Decision

The local companion uses the official TypeScript SDK's stdio transport for external clients and an authenticated loopback bridge for the browser. The browser owns the project and applies operations through existing Runium filesystem, revision, build, test, Python, Git inspection, and snapshot services.

| Candidate | Security and synchronization | Installation and maintenance | Decision |
| --- | --- | --- | --- |
| Local companion | Explicit pairing and origin checks, live browser state, local credentials | Node on macOS, Windows or Linux, browser permission may be required | Selected for the pilot |
| Browser extension | Native messaging can bind an extension to a local host | Requires extension distribution and per-browser registration | Revisit if loopback access proves unreliable |
| Desktop companion | Can manage pairing and lifecycle natively | Separate installers, signing and updates | Deferred |
| Local directory interoperability | Explicit directory access, browser state still needs synchronization | Existing local folder support helps, but unsaved edits need conflict handling | Useful for separate workflows |
| Hosted relay | Can support remote clients with authentication and session isolation | Requires operated infrastructure and identity | Outside this milestone |

The selection follows the [MCP transport specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and the [Chrome local network guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access).

## Observed workflows

| Workflow | Tools and result |
| --- | --- |
| Codex, disposable frontend workspace | Discovered tools, inspected workspace, read source, proposed and applied a new JavaScript helper, built, ran a browser test and created a checkpoint. No shell tools were used by the Codex session. |
| Review and collaboration | Browser integration exercised approval before apply, denied an unauthorized build and rejected stale revisions and traversal. Unit coverage also checks cancellation and restore approval. |
| Python | Browser integration created a Python file and ran it through the Python kernel, observing the expected output. Scientific package workflows were not independently exercised through MCP. |
| Claude Code | The installed client reported the stdio server connected using a temporary configuration. A live model invocation was blocked by an expired OAuth token, so tool invocation through Claude remains unverified. |

Run `RUNIUM_CODEX_CHECK=1 RUNIUM_RUNTIME_CHECK=1 node scripts/verify-local-mcp.mjs` with the local development server running. The optional Claude check requires a valid Claude login.

## Limitations

The initial Codex workflow used a small disposable project. A full React application, a complete imported Runium repository, and a human editing session across multiple browser tabs remain to be assessed through MCP. Revision conflict checks cover concurrent changes to the paired browser project. A browser refresh requires pairing again. Only one workspace can be paired per companion. The browser can restrict HTTPS-to-loopback connections and may require permission. No host shell, remote Git mutation, hosted relay, or direct external-agent chat is provided.
