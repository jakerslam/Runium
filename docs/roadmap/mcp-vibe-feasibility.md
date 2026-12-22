# Future MCP access to Vibe Code workspaces

Prepared 2026-12-22. This is an architecture feasibility note only. Runium has not deployed an MCP server, added MCP endpoints, or enabled remote agent access.

## Core problem

The active Runium project lives in the browser workspace and its browser-local storage. An MCP server does not automatically see that browser state. A future client must be explicitly paired to the correct project and revision, with a clear consent and lifecycle boundary. A global route that accepts project names or arbitrary file paths would not provide project isolation.

## Synchronization options

| Option | Authentication and isolation | Reconnection / conflicts | User approval and ownership | Cost / trade-off |
| --- | --- | --- | --- | --- |
| Authenticated browser-to-server session bridge | Best fit if Runium adds user identity. Browser authorizes a short-lived session bound to one project, a narrow capability set and an explicit revision. | Browser holds the live project; agent requests expire with the session. Revision tokens detect stale edits. Reconnect requires user re-pairing. | Browser remains source of truth. Read, propose, apply, build and restore can have separate grants; mutations require visible confirmation. | Requires authenticated service, secure session relay, durable rate limiting and service operations. |
| Local companion process | Local loopback process can read the Runium workspace only through a paired browser session and local handshake. | Works while the companion and tab are online. Process restart needs re-pairing; shared file/project revisions need a protocol. | Local project remains user-owned. Local process can expose OS data if scopes are broad, so capabilities must be project-scoped. | Avoids remote source storage but adds installation, update, OS permissions and local service attack surface. |
| Optional synchronized remote workspace | User opts into a server-side copy with identity and project ACLs. | Agents can reconnect to durable project state; concurrent browser edits require revision conflict resolution and snapshots. | User explicitly uploads/syncs source and chooses retention. Server becomes a data processor and must offer export/deletion controls. | Highest storage, bandwidth, backup, abuse and operational burden; weakens local-only default. |
| Hybrid bridge plus optional remote copy | Short-lived session is default; a user may explicitly sync a project for offline/long-running work. | Session can resume from a synchronized revision. Must make local/server divergence visible and require a merge choice. | Strongest flexibility, but approval scopes and data location become harder to explain. | Highest implementation and test matrix; should be justified by observed work rather than built speculatively. |

The authenticated browser bridge is the preferred first investigation if Runium adds accounts and a project identity service. Until then, a local companion is the least cloud-dependent alternative for a small pilot. Neither is implemented or approved here.

## Proposed capability vocabulary

These names are candidates, not an API contract:

| Capability | Proposed scope and safeguards |
| --- | --- |
| `workspace_info` | Return paired project ID, display name, current revision and supported operations only. Do not return the user's project list. |
| `list_files` / `read_file` / `search_files` | Read only the paired project; apply protected-file policy and bounded results; return the exact revision used. |
| `propose_changes` | Store a proposal against a base revision; permit only validated write/delete/rename/package operations; never mutate files. |
| `apply_changes` | Require a specific proposal, matching current revision, and a user-approved scope; return applied revision and recovery checkpoint ID. |
| `get_diagnostics` / `run_build` | Operate only on supported in-browser deterministic checks; request explicit approval before expensive or executable tasks if future capabilities need it. |
| `get_preview_status` | Return status and safe diagnostics; never expose browser cookies, arbitrary page content or local network access. |
| `create_checkpoint` / `list_revisions` / `restore_checkpoint` | Keep project-scoped revisions. Restore creates a new revision and recovery checkpoint; it never silently rewinds history. |
| `git_status` | Report only the paired project's supported Git state. Git operations and credential handling need a separate authorization review. |

A future envelope should include a short-lived session identifier, project ID, capability name, bounded arguments and base revision. Responses should include success/error, the revision read or written, and a machine-readable conflict. Session identity, project scope and user authorization must be verified server-side; passing a project ID alone is not authorization.

## Authorization and consistency requirements

Before a protocol exists, its design must answer:

- How does the user pair an agent identity to a particular project and inspect/revoke active sessions?
- Are permissions read-only, propose, apply, build, Git, and restore separate grants?
- What happens when the tab closes, user signs out, project switches, or a session expires?
- How does a remote agent discover a changed revision and recover from stale proposals?
- Can an agent hold multiple projects? If so, how does each project remain separately scoped and audited?
- Which data is retained remotely, for how long, and how can the user delete/export it?
- What transport authentication, rate limit, abuse reporting and credential-redaction evidence are available?

The future adapter must use the same validated proposal/checkpoint path as the UI. It must not add unrestricted filesystem, shell, browser or network tools. MCP connectivity is a transport/interface; it does not solve identity, local IndexedDB access or consent.

## Decision

Keep the current UI-based provider integration and proposal review. Do not add endpoints or a public server until Runium has an explicit identity/session design, a project pairing flow and an approved operational owner. See [the Vibe security review](../security/vibe-code-security-review.md) and [multimodal development vision](multimodal-development-vision.md).
