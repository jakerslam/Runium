# GitHub and agent integration assessment

This assessment records the current integration boundary and the first delivery slice. It intentionally separates UI work from owner-managed identity infrastructure.

## GitHub baseline

| Area | Existing behavior | Friction or gap |
| --- | --- | --- |
| Import | Home import page supports public shallow clone; Studio Git panel supports branch selection, private token, optional full history, and clone cancellation. | GitHub was not an obvious Home action; the public flow was separate from the advanced flow and did not expose branch/history choices. |
| Git | Browser Git supports branches, stage, commit, fetch, fast-forward pull, merge planning/conflict resolution, and push with remote SHA verification. | GitHub operations were inside a collapsed technical section. Token input and everyday workflow remain in Source Control. |
| Publish | GitHub Pages has a separate deployment workflow with confirmation and provider status. | Keep this distinct from source repository import and push. |
| Auth | A caller-supplied fine-grained token is held in React state and sent to GitHub; public reads need no token. | Personal token creation and copying remain manual. No Runium account is required. |

The new Home action routes directly to GitHub import. The import panel supports public repositories without sign-in, branch discovery, an optional private-repository token held in memory, a latest-snapshot/full-history choice, cancellation, and feedback. The token remains outside localStorage and project backups. The full source remains in the Git-backed project after clone.

## Authentication options

| Option | UX | Security and operating cost | Decision |
| --- | --- | --- | --- |
| Fine-grained personal access token | User creates a token, selects repositories and contents permission, then pastes it. | Token can be restricted to selected repositories and contents; still a manual credential step. Browser-only app must not persist it by default. | Keep as advanced fallback and current private-repository path. |
| GitHub App user authorization | Branded authorization consent, revocable access, per-user installation. | Requires a registered GitHub App, callback/service to exchange a client secret safely, hosted token storage/proxy or equivalent, and permission review. | Preferred product direction after owner registers the app and approves its runtime boundary. |
| GitHub App device flow | Suitable for CLI/desktop companion without a callback URL. | App must explicitly enable device flow; companion must safely store or request tokens and scope installations. | Preferred for a lightweight companion if the app owner enables device flow. Do not emulate it with a PAT form. |
| OAuth App | Familiar authorization page. | Broad scope model and client secret cannot be embedded in a public SPA. | Not preferred over a GitHub App. |

### Owner setup needed for first-party authorization

1. Register a Runium GitHub App and choose whether a web callback or device flow is supported.
2. Grant only repository metadata read and contents read/write for selected repositories where push is enabled. Do not request organization-wide access by default.
3. Provide the callback/service deployment and secret storage boundary (or approve the companion device-flow token storage design).
4. Configure client ID and callback URL as deployment settings; keep any client secret server-only.
5. Decide token revocation/expiry handling and confirm user-consent copy before enabling the flow.

Until these owner-controlled prerequisites exist, no client-side OAuth secret or hosted token broker has been added.

## Agent and MCP baseline

The current companion pairs one browser workspace context. It can receive several pending requests, but that is not equivalent to independent agent sessions. The pairing token, project scope, permission mode, revocation, and lifecycle belong to one shared session. The reported client name is not an authenticated identity boundary. Multiple stdio clients can therefore share the paired authority. Do not label that as isolated multi-agent access.

| Capability | Current status | Evidence boundary |
| --- | --- | --- |
| Multiple pending calls | Supported with a bounded pending map. | Requests are concurrent within one shared session. |
| Independent identity | Not supported. | Client name is advisory and mutable; there is no per-client authenticated session ID. |
| Independent read/write permission | Not supported. | Permission mode is attached to the shared pairing. |
| Independent revoke/disconnect | Not supported. | Revoking the pairing clears the shared session and pending work. |
| Concurrent source edits | No per-agent transaction or conflict queue. | Existing project save and Git mechanisms are not a multi-agent conflict protocol. |
| Agent configuration | The UI supplies companion instructions and connection details; external CLIs still require user-side setup. | Do not write user configuration files without showing the diff and an undo path. |

## Multi-agent security design gate

Before adding simultaneous agent identities, define and test: a distinct opaque session ID and secret for each client; server-side project and capability scopes; credentials never shared between clients; one-client disconnect/revoke that leaves other sessions intact; a global revoke; bounded, fair request queues; per-session rate limits; explicit conflict detection for concurrent file mutations; and audit events that do not expose tokens or source. An authenticated client identity must not be inferred from a display name or a shared admin token.

This requires a companion protocol change and a connection-manager model. It is intentionally not simulated by adding several UI cards over the existing shared session.

## Dogfood questions and answers

1. **Can a new user identify GitHub import?** Yes, after this Home action is merged; the action routes directly into the import page.
2. **Can they clone, edit, commit and push?** Existing Studio Git supports the operations, but users still need Source Control and a token for private push. A full UI dogfood session and quick-action polish remain.
3. **Can auth be simplified without a Runium account?** Yes in principle with a GitHub App user/device flow; implementation depends on owner-managed app/service configuration. The current fine-grained token path remains account-free.
4. **How many manual steps connect an agent?** The current flow includes local companion setup, starting/pairing it, and entering the pairing code in Runium; exact elapsed/action measurements must be captured from a clean machine before claiming a number.
5. **Can Runium configure supported agents?** Current UI offers setup guidance, but independent, reversible writes to each supported agent config need dedicated dogfood and regression coverage.
6. **Can multiple Codex instances share one project?** They can address the one paired workspace protocol, but do not receive independent identities or permissions.
7. **Can Codex and Claude Code connect simultaneously?** Current shared pairing may accept multiple stdio clients, but attribution and isolation are absent. Do not treat this as independently safe simultaneous operation.
8. **Are permissions/revocation independent?** No.
9. **Are concurrent changes safe?** Not as a multi-agent transaction; conflict and recovery design is still needed.
10. **Is one companion installation sufficient?** One local companion is the existing architecture; independent client authorization is not yet established.
11. **Would a desktop companion help?** It could improve install, device-flow auth, and process lifecycle, but adds signing/update burden. First improve and measure CLI setup.
12. **What remains?** GitHub App registration and callback/device-flow decisions; complete source-control dogfood; guided agent setup verification; independent multi-session auth/revocation and conflict safety; simultaneous-agent browser evidence; full CI and deployment after the Vercel rate limit clears.

## Delivery sequence

1. Make GitHub import visible and unified on Home. (In progress in the stacked PR.)
2. Replay clone/edit/commit/push and improve repository status/quick actions.
3. Finalize a GitHub App/device-flow architecture after owner configuration exists.
4. Measure clean companion setup and add guided, reversible per-agent setup.
5. Build independent session identity, scoped permissions, revocation and concurrency protections.
6. Add a connection manager and repeat dogfood with public/private GitHub and multiple local agents.
