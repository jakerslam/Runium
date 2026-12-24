# Independent agent connections

The companion pairs one browser project and issues a separate random credential to each stdio client process. A new client starts with no permissions. The user grants its permission in AI Connections after its first tool request. The project permission chosen during pairing sets the maximum available grant. Client names are self-reported and the short connection ID distinguishes simultaneous requests.

## Authorization and lifecycle

- The browser session token remains in browser memory. The local admin credential can register a client but cannot invoke workspace tools.
- Each client credential is scoped to the paired project and its explicit permission. Both the companion and browser enforce the tool permission.
- Each granted client has a separate workspace instance, proposal store, execution cancellation and workflow state. Proposals are bound to the source revision. A change by a person or another client invalidates stale proposals.
- Revoking a client rejects its pending requests and closes its browser workspace. Other grants remain active. Disconnecting the workspace revokes every grant. Restart a revoked client to request access again.
- Requests are limited to two per client and eight overall, with a per-client rate limit of 120 per minute. Up to 16 client registrations are retained during a pairing. Revoke abandoned requests in AI Connections.
- The local OS user can read the companion admin file. A process running as that user can request a new grant but cannot invoke tools before browser approval. Client names do not prove vendor identity. Verify the connection before granting access.

## Verification

Run the development server on port 5214 and then run `node scripts/dogfood-agent-sessions.mjs`. The script creates an isolated browser profile and companion home, connects two real stdio MCP clients, grants different permissions through the UI, checks a conflicting edit, revokes one client and verifies the other remains usable. It captures the rendered connection manager in the evidence folder.

The optional `--real-codex` flag launches two Codex CLI sessions using the existing signed-in account. This incurs normal provider usage. It grants editing to both in the disposable browser project and checks their resulting files. A signed-in Codex CLI is required. Claude Code needs its own valid login for cross-client verification.

See [the integration assessment](assessment.md) for GitHub authorization and external service limitations.
