# Base44 and Base Code competitive assessment

## Scope and evidence

The comparison uses the owner supplied concepts and publicly accessible Base44 documentation. The supplied images show proposed Runium layouts, including a conceptual Vibe overview, session board, insights, search, starters and feedback. They do not establish live product behavior. No authenticated Base44 workspace or subscription was used for this assessment. Behaviors below are documented or advertised unless identified as visible in the supplied concepts. No competitive parity is claimed from images alone.

The initial repository baseline is main at `65248f5`, with Protheus Labs branding on the open branch `feat/protheus-brand-affiliation` at `fb2832d` (PR 266). Inspect the branch and its PR before integrating changes to the branding. Account identity was merged in PR 264 and production sign-in is gated on dedicated provider configuration.

## Sources

- [Base Code getting started](https://docs.base44.com/base-code/getting-started) describes repository selection, setup progress, branch creation, preview and pull requests.
- [Managing Base Code projects](https://docs.base44.com/base-code/managing-projects) describes repository switching, search across sessions, branches, pull requests and pages, keyboard shortcuts and individual GitHub write access.
- [Base Code insights and activity](https://docs.base44.com/base-code/insights) describes merged pull request activity and GitHub history based insights, date and repository filters, nightly refresh and explicit coauthor attribution.
- [Base Code announcement](https://base44.com/blog/news/introducing-base-code) advertises shared cloud environments and teammate sessions. [Product updates](https://base44.com/blog/inside-base-code-updates) distinguish shipped session imports from internal MCP testing.
- [Coding session API](https://docs.base44.com/api-reference/launch-coding-session-on-an-imported-app) describes isolated branches and session progress. The API is in beta.
- [Base44 integrations](https://docs.base44.com/Integrations/Using-integrations) distinguishes app connectors, custom connectors, API keys and MCP. [Custom connectors](https://docs.base44.com/Integrations/custom-connectors) describe OAuth, testing and workspace permissions.
- [First prompt](https://docs.base44.com/Getting-Started/starting-from-your-first-prompt) and [app templates](https://docs.base44.com/Getting-Started/App-templates) describe prompt entry, template search, previews and copying. Some previews use shared demo accounts.
- [App workflows](https://docs.base44.com/Building-your-app/Creating-workflows) and [workspace workflows](https://docs.base44.com/documentation/using-your-workspaces/creating-workspace-workflows) describe scheduled and event triggered backend work. Workspace workflows are described as a gradual rollout.

## Capability comparison

| Capability | Competitive evidence | Runium baseline | Gap and reuse | Complexity and priority |
| --- | --- | --- | --- | --- |
| Home and sessions | Base Code documents a repository selector and session board. The owner concept shows a central composer and four groups. | Home, Vibe conversations, task links and project history already exist. | Offer an optional overview using existing thread and task references. Keep direct thread access. | Medium, high |
| Search | Base Code documents Cmd or Ctrl K search across repositories and current project sessions, branches, PRs and pages. | Home library and settings search, editor Quick Open and command palette, Vibe conversation search. | Add an application search over bounded metadata and existing commands. Preserve source search. | Medium, high |
| Engineering insights | Base Code documents nightly GitHub history and repository/date filtering. | Coordination has task, branch, merge readiness and overlap snapshots. | Derive a small set of metrics from recorded PRs and show freshness and coverage. | Medium, high |
| Activity | Base Code documents merged PR links to GitHub. | Coordination and agent collaboration track separate evidence and statuses. | Present timestamped events with links to their sources where available. Avoid inferred deployments. | Medium, high |
| GitHub | Base Code documents per-user write permission and branch/PR flow. | GitHub connection, local Git, source control and coordination providers exist. | Surface current repository, last check and contextual navigation. Reuse authorization and existing controls. | Low to medium, high |
| Agent handoff | Base Code documents session imports and file references. | Vibe context references include project and source revision, with explicit approval boundaries. | Reuse references for contextual handoffs and disclose outbound data. | Medium, high |
| Connectors | Base44 documents a catalog, workspace connectors and separate app and AI MCP. | Integrations has GitHub, AI, companion, external MCP, Supabase and publishing. | Clarify purpose and permissions in existing rows. Keep project app services separate. | Low, medium |
| Starters | Base44 documents outcome templates, search and live previews. | Runium has technology presets, custom templates and project artwork. | Group outcome starters with accurate runtime requirements and editable source. | Medium, medium |
| Feedback | Owner concept shows subject, details and screenshot drop area. | Private feedback already supports one PNG or JPEG, optional contact and explicit diagnostics consent. | Add paste and drop for the existing single image limit, preview and removal. | Low to medium, medium |
| Automation | Base44 documents backend schedules, triggers and run history. | Runium has local development workflows and explicit agent permissions. | Scheduled checks need a separately authorized runner. | High, defer |
| Shared execution | Base Code advertises cloud workspaces and shared previews. | Runium supports browser previews, local companion and independent export. | Shared remote runtimes and cross device synchronization need a separate security and cost design. | High, defer |
| Messaging | Base44 documents connected Slack and other app services. | Runium has local agent conversations and MCP. | Evaluate a scoped notification or approval channel only when demand and consent are clear. | High, defer |

## Architecture and decisions

Runium already has independent development views, local source ownership, Git durability, explicit agent permissions and optional account identity. Its browser previews and exportable source support work without a hosted runtime. These strengths are documented in [cross view craftsmanship](../quality/cross-view-craftsmanship.md), [Home craftsmanship](../quality/home-workspace-craftsmanship.md), [agent collaboration](../architecture/agent-collaboration.md), [local MCP security](../architecture/local-mcp-security.md), [account identity](../architecture/account-identity.md), [Visual Dev foundations](../architecture/visual-dev-foundations.md) and [integrated release fortification](../quality/integrated-release-fortification.md). Protheus Labs branding was subsequently merged in PR 266.

The coordination model owns task status and repository snapshots. Vibe owns conversation history and revision aware context references. A session view should link these records without creating a second task lifecycle. An assignee or saved instruction cannot establish active execution. Repository connection and account identity remain separate from agent authorization.

Use existing authorized GitHub snapshots for initial insights. Count only observed records within the stated date range and disclose incomplete history. A merged pull request is not proof of production deployment. Missing data must remain unknown. Avoid attributing AI work from style or commit frequency. Explicit provider attribution and self reports have different evidentiary weight.

Search should use bounded project metadata and existing navigation definitions. Do not load all source files or send queries to a remote service. Preserve editor Quick Open and command shortcuts. A lightweight search dialog can show project context and result type while keeping permissions at the destination.

The reference feedback flow can be improved within the current single image limit. Adding multiple screenshots requires a separate aggregate limit and server validation design. Connected app services and agent tools have different permission scopes. Reuse maintained SDKs or MCP servers when demand supports an integration.

## Deferred opportunities

Scheduled checks need a supported runner, stored authorization, bounded execution and a way to revoke access. Browser tabs cannot reliably schedule background work. Messaging requires provider authorization, identity mapping and explicit approval for mutations. Shared cloud workspaces require isolated execution, secret handling, network policy, storage ownership, billing and operational support. Account sign in alone provides none of these capabilities.

The supplied concepts guide presentation and hierarchy. They contain illustrative values and session names. Live product screenshots, paid feature behavior and authenticated Base Code interaction remain unverified in this assessment.
