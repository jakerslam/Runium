# Daily driver: connection readiness

## Trust and lifecycle

GitHub PATs, provider keys and incoming MCP bearer tokens are session credentials. Keep them in memory; do not put them in project exports, URLs or browser storage. Reloading the page requires reconnecting. A local companion's project and permission grants are separate from provider credentials. Disconnect removes the local session; it does not revoke a PAT at its issuer. Revoke it in the provider's settings if needed.

The browser calls provider APIs through Runium's fixed provider gateway. This means the gateway receives the key; use trusted deployments. Incoming MCP connects directly to the specified public HTTPS origin, subject to browser CORS, with redirects and cookies disabled. Browser address validation cannot establish that a DNS name resolves to a public address. Do not treat it as a network isolation boundary. The local companion remains loopback-only; see [its security review](../architecture/local-mcp-security.md).

## GitHub authorization path

Prefer a GitHub App for fine-grained repository permissions and short-lived tokens. The existing PAT path remains available for manual use. App registration and a token-handling backend are external requirements; no app registration or live OAuth flow is configured here.

An owner would register an app under the intended account, set the production callback URL to the deployed backend's registered callback, enable user authorization and request only the required repository permissions (metadata read, contents read/write only for publishing). Restrict installation to selected repositories. Configure the app ID, client ID, client secret and private key as server secrets, and implement state validation, token exchange, expiry, refresh rotation, revocation and session protection before enabling the UI. Never expose the client secret or private key to the browser. Verify a limited installation in a disposable repository before enabling writes. See [GitHub App best practices](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app) and [refresh guidance](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/refreshing-user-access-tokens).

## MCP

Incoming HTTP supports connection, discovery and manually approved invocation. Review now shows server, tool, project and arguments; a read-only annotation is explicitly an unverified server hint. Results are attributed to the server and tool, bounded, and the supplied bearer token is redacted. Results are data, not instructions. Agent-selected MCP execution is not implemented; manual result attachment is explicit.

OAuth is not supported by the incoming UI. The [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-03-26/basic/authorization) describes protected resource discovery and resource-bound authorization. Implementing it requires validated issuer and redirect discovery, PKCE, resource and scope binding, expiration and revocation handling; do not add a generic proxy. Browser CORS and provider registration remain deployment constraints.

Outgoing MCP uses the local companion and explicit project grants. An isolated Codex CLI profile used its tools with local Ollama in the [recorded comparison](../../benchmarks/daily-driver/results/codex-ollama-sample.json). Claude Code 2.1.173 retrieved workspace identity and file listings in the [read replay](../../benchmarks/daily-driver/results/claude-code-local.json). A separate [review replay](../../benchmarks/daily-driver/results/claude-code-review.json) inspected and approved a proposed file in Runium and verified the applied file in the listing. Run `node scripts/verify-claude-mcp.mjs` against a running development server, setting `RUNIUM_TEST_ORIGIN` if needed. Set `RUNIUM_CLAUDE_REVIEW=1` and `RUNIUM_CLAUDE_MODEL=gemma4:12b` for the recorded review path. Codex also completed a [review replay](../../benchmarks/daily-driver/results/codex-review-local.json) with local `gemma4:12b`, including an explicit Runium approval and final file listing. Run `node scripts/verify-codex-mcp.mjs` against the same development server to repeat it.

Antigravity CLI 1.6.1 accepted an isolated MCP configuration and initialized ACP. Its isolated session returned “Authentication required” before MCP discovery, so client compatibility remains unverified. No existing client configuration or credentials were changed. Cursor was not installed in the inspected environment.

## Provider verification

OpenAI, Anthropic, Gemini, OpenRouter and Ollama Cloud adapters currently expose text streaming through Runium. No native tool calling or structured output is requested by this gateway, and model context limits are unknown. Ollama Cloud is hosted; local Ollama is not provided by this adapter. Provider model discovery is not proof of inference or tool support. Live inference requires owner-provided credentials and spending authorization; no credentials were supplied for this campaign. Fixture tests verify stream framing, interruption and redaction, not live provider compatibility.

## Remaining verification

Use a trusted authorized HTTP MCP server and disposable project to verify initialization, negotiated version, discovery, read and approved write, error recovery and disconnect. Record transport and server version. Verify a real external client against the local companion and revoke its grant. A real provider account is needed to verify model discovery, inference, cancellation and billing limits. No live account or external client configuration was changed during this work.
