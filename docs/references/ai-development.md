# AI development references

Reviewed 2026-12-22. AI product capabilities change quickly. These profiles record documented workflows and infrastructure boundaries, not comparative model quality or reliability benchmarks.

## Replit

- **Product / official sources:** [Replit](https://replit.com/), [Agent overview](https://docs.replit.com/features/agent/overview), [Visual Editor](https://docs.replit.com/design/visual-editor), [checkpoints and workflow guidance](https://docs.replit.com/learn/build-with-agent).
- **Repository / license:** Hosted product and agent are proprietary; no public product source repository was identified.
- **Capabilities and architecture:** Conversational agent creation, planning, project files, preview, deployment, checkpoints, design canvas and visual editor. Docs say deterministic text/style/layout edits update source directly without AI credits; hidden complexity may be routed to Agent. Replit manages project and deployment infrastructure.
- **Interaction and visual strengths:** Agent, code, preview and direct visual refinement meet in one project editor. Checkpoints give the user a visible recovery path; contextual agent entry points reduce mode switching.
- **Limitations and infrastructure:** Hosted compute, accounts and plan/usage controls are part of the product. Vendor docs acknowledge some visual elements cannot be edited directly and require the agent. Exact architecture and all portability boundaries are not disclosed in the cited sources.
- **Reusable implementation / Runium lesson:** Separate deterministic visual edits from semantic agent edits and show the user which path will run. Keep direct source access and inspectable checkpoints. Product is a behavior reference; no product source is available for reuse.
- **Evidence / confidence:** Official docs support described features and documented limitations (**high**); service quality and positioning are not independently measured.

## Lovable

- **Product / official sources:** [Lovable](https://lovable.dev/), [docs](https://docs.lovable.dev/), [FAQ](https://docs.lovable.dev/introduction/faq), [support policy](https://docs.lovable.dev/introduction/support-policy).
- **Repository / license:** Hosted product is proprietary; no public product source repository was identified.
- **Capabilities and architecture:** Conversational app generation with project code editor, preview, Git provider sync and code export. Vendor docs state projects can be self-hosted and source belongs to the user subject to third-party rights. Connecting Git creates a new repository rather than attaching an existing one, according to the current FAQ.
- **Interaction and visual strengths:** Prompt-first flow keeps a live application result close to conversation; repository sync/export offer a path into standard source workflows.
- **Limitations and infrastructure:** Account/service, model and usage dependencies apply. The documented Git onboarding boundary can affect existing repository workflows; app database/services can be separate from exported code. Product claims about complete portability must be evaluated per integration.
- **Reusable implementation / Runium lesson:** Use the live application preview as a conversational feedback target, but make import/export and repository authority visible. No product source is available for reuse.
- **Evidence / confidence:** Official FAQ and docs support export, Git and hosting claims (**high** for documented behavior; no self-host migration was run in this pass).

## Bolt

- **Product / official sources:** [Bolt](https://bolt.new/), [support docs](https://support.bolt.new/building), [visual edits](https://bolt.new/blog/visual-edits), [design systems](https://support.bolt.new/design-system), [release notes](https://support.bolt.new/release-notes), [Bolt open-source app](https://github.com/stackblitz/bolt.new).
- **Repository / license:** The Bolt app repository is public and MIT licensed; verify repository scope and current dependency notices. The hosted Bolt service and WebContainers runtime have separate service and commercial terms.
- **Capabilities and architecture:** Browser-hosted conversational app building, live preview, code view, history/recovery, Git/connector workflows, component/design-system context and click-to-edit visual changes. Official visual-edit docs say edits can be batched and sent to the model; that feature is AI-backed rather than a deterministic source transform. Bolt runs on StackBlitz WebContainers technology according to StackBlitz/Bolt materials.
- **Interaction and visual strengths:** One surface joins prompt, running app, code and selected-element feedback. Change batching avoids a prompt/wait/check cycle for each small visual adjustment.
- **Limitations and infrastructure:** Hosted service and token/model usage, browser runtime constraints and supported package compatibility apply. Current visual edit scope documents text and styling, not layout drag/reorder; applying a batch consumes model tokens. Some newer project storage versions do not offer Open in StackBlitz per release notes.
- **Reusable implementation / Runium lesson:** MIT application source is a worthwhile study candidate after checking exact files, dependency licenses and relevant test coverage. The visual interaction is a precedent, not proof of universal DOM/source mapping. Keep any Runium deterministic edit distinct from this model-backed approach.
- **Evidence / confidence:** Official support docs, release notes and repository directly support features and documented limits (**high**).

## Cursor

- **Product / official sources:** [Cursor](https://cursor.com/), [changelog](https://cursor.com/changelog), [parallel agent and Design Mode update](https://cursor.com/changelog/page/11), [Cloud Agents updates](https://prod.cursor.com/changelog/page/3).
- **Repository / license:** Cursor application is proprietary; no public product source repository was identified. The editor has VS Code-family interaction/API lineage, but that does not imply all VS Code extensions or assets are licensed for reuse.
- **Capabilities and architecture:** IDE editor plus codebase indexing, inline assistance, agent editing, cloud agents, worktrees/remote environments and browser-based design feedback are described across current changelogs. Cursor documents local, worktree, cloud and remote SSH execution choices. Internal agent implementation is not fully public.
- **Interaction and visual strengths:** Agents sit within an IDE workflow, while Design Mode can target a rendered browser element for a more precise request. Parallel agent tabs and isolated worktrees support concurrent review and experimentation.
- **Limitations and infrastructure:** Cloud and model workflows depend on vendor services and connected repository/environment configuration. Isolation and permissions differ by execution mode; local, SSH and cloud should not be conflated. Product pricing and model availability are volatile.
- **Reusable implementation / Runium lesson:** Study element-to-context targeting and isolated change review; preserve model-neutral project APIs and explicit diff/checkpoint boundaries. No Cursor product source is available for reuse.
- **Evidence / confidence:** Current vendor changelog supports the described workflows (**high** for documented release behavior; no product account was exercised here).

## OpenAI Codex

- **Product / official sources:** [Codex](https://openai.com/codex/), [CLI repository](https://github.com/openai/codex), [CLI documentation](https://developers.openai.com/codex/cli/).
- **Repository / license:** Codex CLI repository is Apache-2.0. Cloud service, app and integrations have product terms separate from the open CLI repository.
- **Capabilities and architecture:** Local CLI coding agent with repository file, shell and tool operations, sandbox/approval settings and optional managed cloud task environments. CLI source is publicly inspectable; this does not make hosted inference or cloud execution self-hosted.
- **Interaction and visual strengths:** Task-oriented agent operation, command output, explicit approval boundary and a clear local-versus-cloud distinction. Worktrees are a useful way to isolate separate tasks.
- **Limitations and infrastructure:** Model access needs an authorized account or API credentials. Cloud use requires provider infrastructure; local operation still depends on a model service unless configured otherwise. Sandbox policy and network access must be configured for the task.
- **Reusable implementation / Runium lesson:** The CLI is an implementation reference for provider boundaries, policies and agent event states; review Apache notices, dependencies and platform-specific code before any reuse. Keep file edits and commands reviewable and cancellation explicit.
- **Evidence / confidence:** Official repository and docs support the described interfaces and license (**high**).

## Claude Code

- **Product / official sources:** [Claude Code](https://code.claude.com/docs/en/overview), [how it works](https://code.claude.com/docs/en/how-claude-code-works), [features and extension points](https://code.claude.com/docs/en/features-overview), [hooks](https://code.claude.com/docs/en/hooks).
- **Repository / license:** Claude Code product is proprietary; no public source repository for the product was identified. Open-source sandbox and MCP components are separate projects with their own licenses.
- **Capabilities and architecture:** Terminal, editor, desktop, browser and CI entry points share an agentic tool workflow. Docs describe file operations, search, shell execution, hooks, skills, subagents and MCP tools. A local process can act on local files; remote execution modes are separately described.
- **Interaction and visual strengths:** Project instructions, hooks and skills separate durable context, deterministic lifecycle automation and reusable workflows. Permission decisions and MCP integration expose control points around tool use.
- **Limitations and infrastructure:** Model API access and plan/organization terms apply. Tool-enabled local operation has security implications; hooks and MCP servers extend those capabilities and must be permission-scoped. Product implementation is not open for reuse.
- **Reusable implementation / Runium lesson:** Prefer standardized tool adapters and deterministic hooks for formatting/validation. Expose permission scope and running state; don't assume an agent product’s local file access or safety guarantees transfer to a browser app.
- **Evidence / confidence:** Official docs establish extension surfaces and execution interfaces (**high**); no product account was exercised.

## v0

- **Product / official sources:** [v0](https://v0.dev/), [docs](https://v0.dev/docs).
- **Repository / license:** Hosted product is proprietary; no public product source repository was identified.
- **Capabilities and architecture:** Prompt-driven generation and iteration for web interfaces with source/code access and Vercel deployment integration. This is a frontend-generation reference; public docs do not establish a general local IDE or universal code synchronization architecture.
- **Interaction and visual strengths:** Generated interface, code and preview make a short design-to-running-UI loop. Existing component conventions and framework context are important to output usefulness.
- **Limitations and infrastructure:** Depends on vendor model/service and deployment ecosystem. Framework and deployment assumptions need verification in each project. Features and quota gates can change.
- **Reusable implementation / Runium lesson:** Use as a reference for project-context prompting and generated-preview interaction, not as proof that AI-generated interfaces provide bidirectional visual editing. No product source available for reuse.
- **Evidence / confidence:** Official website/docs establish product positioning and documented workflows (**medium-high**); architecture and interoperability detail is incomplete.
