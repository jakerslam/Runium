# Code Mode integration

## Decision

Experimental only. The opt-in prototype composes existing read-only Runium tools. The ordinary tool interface remains the default. The [tournament](../quality/code-mode-tournament.md) found reduced input size in some runs, with lower correctness for the tested code-capable local model. No hosted execution or native activation is introduced.

## Acquisition

We examined Cloudflare's [Code Mode documentation](https://developers.cloudflare.com/agents/api-reference/codemode/), [source](https://github.com/cloudflare/agents/tree/1e22659ab14a52762165c66f8b21deb13259fdd1/packages/codemode) and published `@cloudflare/codemode` 0.5.11 package. The package is MIT licensed. Its browser export provides schema-to-TypeScript descriptions, tool normalization and the executor contract. Its browser iframe executor uses an opaque-origin frame and message mediation. Its timer cannot interrupt synchronous code running on the frame's main thread. Cloudflare's hosted worker and durable execution facilities require Cloudflare infrastructure and are outside the local-first boundary.

We pinned the browser package and reused `createBrowserCodeTool` with a Runium executor. The additional `@cfworker/json-schema` dependency validates external MCP input schemas. No Cloudflare account or hosting is required. The Cloudflare browser code is loaded on demand. A production bundle smoke test exercised the generated worker with the minified output. Browser support requires sandboxed srcdoc frames, blob workers, CSP and modern AbortSignal support. Unsupported browsers return an execution error and can continue with ordinary tools.

## Execution and permissions

The shared registry in `mcp/registry.mjs` remains the source of tool descriptions, schemas and permission modes. `src/runtime/codeMode.ts` applies an explicit read-only allowlist to that registry. Calls dispatch through `RuniumMcpWorkspace.invoke`, which retains project and permission checks and uses the existing workspace services. Tool arguments are parsed again at the boundary. Search and describe expose only the available catalog. The list includes workspace info, file listing/reading/search, symbol and architecture queries, diagnostics, development task listing, Git status/history/diff and checkpoint listing. Availability follows the bound connection mode.

The executor runs untrusted JavaScript in a disposable dedicated worker owned by an opaque-origin sandboxed frame. The host checks the message source and validates each tool invocation against the bound project and live authorization. Frame CSP denies network connections and external resources. The worker removes network and nested-worker entry points. No native shell, filesystem handle, credentials or mutation capability is provided to the program. The host terminates the frame on timeout, cancellation or project change. Limits are 10 seconds, 32 calls, four concurrent calls, 32,000 source characters, 128,000 output characters, 48,000 characters per tool result, 512,000 cumulative returned characters and six failures. These are application limits, not hard browser memory or CPU quotas. A malicious program can still consume resources before termination. Some host operations cannot be interrupted immediately.

Vibe Code requires explicit project-context access and a separate experimental toggle. A plan and its tool activity appear in the existing conversation activity. Results are sent back as untrusted data. The model may request at most four plans per turn. Disabling access aborts the turn. Ordinary chat and existing proposal review remain available. Code Mode cannot approve changes, run tasks or invoke native execution. Existing mutation proposals and checkpoints retain their separate human review.

## MCP

The paired-agent tool `run_code_mode` is disabled by default and enabled per paired agent in AI Connections. The usual MCP tools remain available. The paired agent must still satisfy existing connection and project authorization. Session activity records plan and tool outcomes in bounded history. Disconnect and revocation invalidate execution.

Incoming MCP tools require a healthy connection for the same project, a read-only annotation without a destructive hint, and an explicit user trust selection for that exact tool. Annotations are untrusted hints. Grants are tab-local and bind connection, tool and schema fingerprint. Changes or revocation invalidate the grant. External arguments are JSON-schema validated and responses are filtered for common credential patterns and sensitive keys. Redaction is best effort and cannot recognize every secret in arbitrary source or external output. Tool results and descriptions remain untrusted input. External servers can misrepresent read-only behavior, so users must trust the server before granting access.

## Failure and extension

Errors return to the caller as bounded messages. Users can disable the experiment and use ordinary tools. Inspect activity before relying on a generated plan. Further tools must be added to the explicit allowlist after reviewing their side effects and authorization. Mutation, approvals and native task execution need separate design and human authorization. No automatic escalation is implemented. A future native executor would need independently enforced isolation and resource quotas.
