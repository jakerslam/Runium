# GitHub and agent integration assessment

This assessment records the current integration boundary and the first delivery slice. It intentionally separates UI work from owner-managed identity infrastructure.

## GitHub baseline

| Area | Existing behavior | Friction or gap |
| --- | --- | --- |
| Import | Home import page supports public shallow clone; Studio Git panel supports branch selection, private token, optional full history, and clone cancellation. | GitHub was not an obvious Home action; the public flow was separate from the advanced flow and did not expose branch/history choices. |
| Git | Browser Git supports branches, stage, commit, fetch, fast-forward pull, merge planning/conflict resolution, and push with remote SHA verification. | GitHub operations were inside a collapsed technical section. Token input and everyday workflow remain in Source Control. |
| Publish | GitHub Pages has a separate deployment workflow with confirmation and provider status. | Keep this distinct from source repository import and push. |
| Auth | A caller-supplied fine-grained token is held in React state and forwarded through the Git gateway for Git transport; public reads need no token. | Personal token creation and copying remain manual. No Runium account is required. |

The new Home and Library actions route directly to a dedicated GitHub import page. The import panel supports public repositories without sign-in, branch discovery, an optional private-repository token held in memory, a latest-snapshot/full-history choice, cancellation, and feedback. The token remains outside localStorage and project backups. The full source remains in the Git-backed project after clone. See [Home entry](evidence/github-home-entry.png) and [import form](evidence/github-import-form.png).

For an HTTPS GitHub origin, Source Control now shows the repository, branch, cached synchronization counts, and direct Fetch, Pull, Push, and Open on GitHub actions. Counts are explicitly cached until a fetch; pushing still requires a token and confirmation. Generic public origin actions are hidden for GitHub to avoid duplicate controls. See [repository actions](evidence/github-repository-actions.png). The opt-in `RUNIUM_LIVE_GITHUB=1` browser test imports a real public repository and checks the visible actions and token focus without pushing.

## Authentication options

| Option | UX | Security and operating cost | Decision |
| --- | --- | --- | --- |
| Fine-grained personal access token | User creates a token, selects repositories and contents permission, then pastes it. | Token can be restricted to selected repositories and contents; still a manual credential step. Browser-only app must not persist it by default. | Keep as advanced fallback and current private-repository path. |
| GitHub App user authorization | Branded authorization consent, revocable access, per-user installation. | Requires a registered GitHub App, callback/service to exchange a client secret safely, hosted token storage/proxy or equivalent, and permission review. | Preferred product direction after owner registers the app and approves its runtime boundary. |
| GitHub App device flow | Suitable for CLI/desktop companion without a callback URL. | App must explicitly enable device flow; companion must safely store or request tokens and scope installations. | Preferred for a lightweight companion if the app owner enables device flow. Do not emulate it with a PAT form. |
| OAuth App | Familiar authorization page. | Broad scope model and client secret cannot be embedded in a public SPA. | Not preferred over a GitHub App. |

This comparison follows [GitHub's guidance on when to build a GitHub App](https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/deciding-when-to-build-a-github-app), which favors GitHub Apps for fine-grained repository access and recommends fine-grained PATs over classic PATs where tokens are appropriate. GitHub documents device authorization for GitHub Apps and requires it to be enabled in the app registration; see [registering a GitHub App](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) and [generating a user access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app). The OAuth comparison is based on GitHub's [OAuth authorization documentation](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps).

### Owner setup needed for first-party authorization

1. Register a Runium GitHub App and choose whether a web callback or device flow is supported.
2. Grant only repository metadata read and contents read/write for selected repositories where push is enabled. Do not request organization-wide access by default.
3. Provide the callback/service deployment and secret storage boundary (or approve the companion device-flow token storage design).
4. Configure client ID and callback URL as deployment settings; keep any client secret server-only.
5. Decide token revocation/expiry handling and confirm user-consent copy before enabling the flow.

Until these owner-controlled prerequisites exist, no client-side OAuth secret or hosted token broker has been added.

## Agent and MCP assessment

The companion now issues separate client credentials within one paired project. New clients have no access until explicitly granted a permission in AI Connections. Each grant is capped by the workspace permission. Independent revocation cancels pending requests for that client, while other clients remain connected. The client-reported name is advisory. See [the security design](agent-sessions.md) for limits and the local OS trust boundary.

The private 0.4.0 companion provides `runium-mcp setup` for a read-only preview and `setup --apply` for interactive approval. It uses supported client commands, skips existing or uncertain entries, and verifies configuration. It never launches an agent or grants project access. Install the packaged release and follow [package setup](../architecture/mcp-package.md). An isolated interactive setup run configured and verified both Codex and Claude entries while preserving unrelated entries. Claude configuration verification does not establish a valid provider login. Configuration checks and actual connected sessions are separate verification steps.

## Integration answers

1. **Can a new user identify GitHub import?** Yes. Home and Library expose Import from GitHub directly.
2. **Can users clone, edit, commit and push efficiently?** Yes. Source Control provides repository actions and verifies pushed commits. A token and explicit push confirmation are required.
3. **Can authorization be simpler without Runium accounts?** A GitHub App can provide selected-repository consent without a Runium account. Owner configuration is still required. Fine-grained tokens remain the working fallback.
4. **How many manual actions connect an agent?** The production browser replay took four clicks and two text entries to pair, excluding installation, CLI configuration and individual agent grants. A returning session after restarting the companion and browser also took four clicks and two text entries. Start and pair require two terminal commands per restart. Each agent requires its own grant.
5. **Can the companion configure agents with permission?** Yes. The CLI previews and prompts before adding supported Codex and Claude entries. Existing settings are preserved. Configuration does not authorize workspace access.
6. **Can multiple Codex instances share a project?** Yes. Two real Codex CLI sessions completed tool calls against the same isolated browser project.
7. **Can Codex and Claude Code connect simultaneously?** The protocol supports different clients. A live Claude run was blocked by expired authentication, so simultaneous Codex and Claude execution remains unverified.
8. **Are permissions and revocation independent?** Yes within the companion trust boundary. Tests and browser replay verified one client was revoked while another remained usable. Processes under the same OS account can request a new grant, but cannot grant themselves access.
9. **Are conflicting edits safe?** Proposals are revision-bound. Browser replay rejected a stale agent proposal and preserved a human edit. Private GitHub replay also resolved a divergent merge before pushing.
10. **Is one companion sufficient?** Yes. One companion serves multiple separately authorized stdio clients.
11. **Would a desktop companion improve onboarding?** It could improve installation and lifecycle management, with signing and update costs. Keep the guided CLI until further measurements justify a desktop app.
12. **What remains owner-controlled?** GitHub App registration and hosting decisions, deployment secrets and permission approval, and valid Claude credentials for a cross-client live test. Live publication to a newly created empty private repository was not verified because creating one requires owner authorization.

## Executed verification

- [Public import](evidence/public-github-import.png) used real Git transport. [Home entry](evidence/github-home-entry.png), [import form](evidence/github-import-form.png), and [repository actions](evidence/github-repository-actions.png) show the rendered interface. Branch selection tests use mocked GitHub metadata.
- The opt-in private GitHub replay imported an existing authorized test repository, edited, committed, pushed, fetched and resolved a divergent merge. Remote SHAs were independently checked. [Sanitized results](evidence/private-github.json) omit private branch names and commit IDs.
- [Two Codex sessions](evidence/codex-sessions.json) used the real companion and completed edits. [Connection manager](evidence/independent-agent-connections.png) shows both grants. Separate stdio client replay checked permission differences, stale revisions, human changes and independent revocation.
- Claude's actual CLI returned an expired authentication error. Reauthenticate the CLI before repeating the cross-client run.
- The empty-repository connection flow verifies write access and emptiness, requests publication consent, scans local history for sensitive content and never force pushes. Its UI test uses mocked repository metadata. It does not create GitHub repositories.

## Companion management options

| Candidate | Tradeoff | Decision |
| --- | --- | --- |
| Guided CLI | Reuses the private Node 24 package and supported client commands. | Shipped with preview, approval and verification. |
| Local management page | Adds another authenticated loopback surface. | Defer. |
| Desktop companion | Could simplify installation and lifecycle, with signing, updates and platform support costs. | Defer pending measured need. |

Client setup follows [OpenAI MCP guidance](https://developers.openai.com/learn/docs-mcp) and [Claude Code MCP guidance](https://code.claude.com/docs/en/mcp). Git workflow references include [VS Code remotes](https://code.visualstudio.com/docs/sourcecontrol/repos-remotes), [GitHub Desktop push](https://docs.github.com/en/desktop/making-changes-in-a-branch/pushing-changes-to-github-from-github-desktop), [Codespaces](https://docs.github.com/en/codespaces/quickstart), [Replit imports](https://docs.replit.com/build/import-from-providers), [Cursor MCP](https://cursor.com/guides/coding-agent-mcp), and [LM Studio server setup](https://lmstudio.ai/docs/cli/serve/server-start). These references informed the design review.

## Production verification record

The [production app](https://runium.vercel.app/) was exercised in isolated browser profiles after merging PR #90. The public import, edit, preview, save, reload and ZIP export took 12 clicks and 3,921 ms in one run, with 1,976 ms to import the MIT-licensed `sindresorhus/is-plain-obj` repository. No changes were pushed to the public repository. The first pairing took 678 ms and the returning pairing 546 ms, excluding installation and terminal commands. Both took four clicks and two text entries. The browser was granted local-network access for the production origin. These are single-run measurements and exclude typing time for human users.

Reproduce with `node scripts/dogfood-github-public.mjs` and `node scripts/dogfood-returning-agent.mjs`. Both use isolated browser profiles. Set `RUNIUM_DOGFOOD_URL` to test a local or preview deployment. The returning test starts and stops a temporary companion and requests browser local-network permission for the chosen origin.
