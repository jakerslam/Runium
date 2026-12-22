# Agent orchestration references

Reviewed 2026-12-22. The useful common denominator is an explicit tool/workspace interface, observable activity, bounded permissions and recoverable file changes. “Multi-agent” is not a product requirement by itself.

## Coding agents

### OpenHands

- **Product / official sources:** [OpenHands](https://openhands.dev/), [docs](https://docs.openhands.dev/overview/introduction), [Agent Canvas architecture](https://github.com/OpenHands/OpenHands/blob/main/docs/architecture.md), [current repository](https://github.com/OpenHands/OpenHands).
- **Repository / license:** Current OpenHands repository is MIT. The newer Software Agent SDK, legacy repository, product apps and docs can be separate repositories with separate status/licenses; verify the exact layer.
- **Capabilities and architecture:** Open platform offers a desktop/local or hosted UI, Agent Server and Software Agent SDK. Current architecture docs separate Agent Canvas UI from execution, runtime isolation and optional automation services. Workspace implementations can vary while agents call the same SDK/API boundary.
- **Interaction and visual strengths:** Conversation, terminal, browser and files can be inspected in one workspace. Local, remote and hosted backend selection makes execution location explicit.
- **Limitations and infrastructure:** Reliable execution of arbitrary commands requires a sandbox/runtime and backend. Hosted options have provider/account cost; self-hosting transfers operations and security ownership to the adopter.
- **Reusable implementation / Runium lesson:** Strong architectural reference for separating UI, agent API and workspace backend. Evaluate SDK license/repo independently; avoid importing the whole stack before user demand demonstrates a need for isolated execution.
- **Evidence / confidence:** Official docs and repository directly describe current boundaries and license (**high**).

### Cline

- **Product / official sources:** [Cline](https://cline.bot/), [docs](https://docs.cline.bot/), [task management](https://github.com/cline/cline/blob/main/docs/core-workflows/task-management.mdx), [MCP docs](https://github.com/cline/cline/blob/main/docs/mcp/mcp-overview.mdx), [repository](https://github.com/cline/cline).
- **Repository / license:** Active public repository, Apache-2.0.
- **Capabilities and architecture:** Coding agent offered as an IDE extension, CLI assistant and SDK. Task history captures prompts/actions; file changes can have Git-based checkpoints. MCP tools can be added. Approval and auto-approval settings control tool actions.
- **Interaction and visual strengths:** User-visible task boundaries, action approval, persistent task history and checkpoints make recovery part of the interaction model.
- **Limitations and infrastructure:** IDE extension deployment and tool permission surface are broader than a simple in-browser chat. Model/API credentials or provider service are required. MCP servers can access external data and tools and need independent vetting.
- **Reusable implementation / Runium lesson:** Candidate reference for task event schema, checkpoints and tool-level permission UI. Source is Apache-2.0 but requires dependency and security review; no need to copy its full extension architecture.
- **Evidence / confidence:** Current official docs/repo support workflow and license (**high**).

### Aider

- **Product / official sources:** [Aider](https://aider.chat/), [docs](https://aider.chat/docs/), [repository](https://github.com/Aider-AI/aider), [repository map](https://aider.chat/docs/repomap.html), [edit formats](https://aider.chat/docs/more/edit-formats.html).
- **Repository / license:** Active public project, Apache-2.0.
- **Capabilities and architecture:** Terminal-based pair programmer with repository map/context selection, multiple model providers, structured file-edit formats and Git-aware workflows. The repo map ranks symbols and files to fit context; different models use different edit protocols.
- **Interaction and visual strengths:** Minimal UI exposes the repo and edit loop; source diffs and Git form familiar recovery/review primitives. Context is intentionally managed rather than sending every file.
- **Limitations and infrastructure:** Requires local CLI/toolchain and model access; CLI interaction is less approachable to nontechnical users. Context ranking and patch formats are fallible and repository-dependent.
- **Reusable implementation / Runium lesson:** Study context budgeting, patch validation and model-specific edit protocols. Keep a provider-neutral interface and retain stale-source checks. Public source can be considered under Apache-2.0 after review.
- **Evidence / confidence:** Official docs and source repository support the architecture and license (**high**).

### Codex

Canonical product profile: [OpenAI Codex](ai-development.md#openai-codex).

### Claude Code

Canonical product profile: [Claude Code](ai-development.md#claude-code).

## Agent frameworks and protocols

### OpenAI Agents SDK

- **Product / official sources:** [OpenAI Agents SDK](https://openai.github.io/openai-agents-python/), [Python repository](https://github.com/openai/openai-agents-python), [JavaScript repository](https://github.com/openai/openai-agents-js).
- **Repository / license:** Public SDKs; the Python repository is MIT. Confirm the exact language package’s license and current version before use.
- **Capabilities and architecture:** Lightweight agent/tool/runner model with handoffs, guardrails, tracing, hosted/remote MCP tool use and voice-specific capabilities. It is an application framework, not an isolated execution environment by itself.
- **Interaction and visual strengths:** Explicit handoff and tool calls can be exposed as understandable activity events, while tracing supports debugging.
- **Limitations and infrastructure:** The framework does not provide a general secure runtime for arbitrary project code; host must supply workspace, secrets, policy and persistence. API/service dependencies apply for hosted models.
- **Reusable implementation / Runium lesson:** Useful for a minimal model/tool integration comparison and trace schema. Do not infer that SDK approval or tracing replaces application-level diff review and runtime isolation.
- **Evidence / confidence:** Official docs/repositories support capabilities and public status (**high**).

### LangGraph

- **Product / official sources:** [LangGraph docs](https://docs.langchain.com/oss/python/langgraph/overview), [repository](https://github.com/langchain-ai/langgraph).
- **Repository / license:** Active public repository, MIT.
- **Capabilities and architecture:** Low-level graph runtime for long-running, stateful agents. Explicit nodes/edges and shared state allow deterministic and model-driven steps, checkpoints, resume, streaming and human intervention. It does not prescribe a prompt or complete agent architecture.
- **Interaction and visual strengths:** State transitions are explicit, traceable and can be paused for human review; durable execution is a separate runtime concern from the UI.
- **Limitations and infrastructure:** Adds a framework and persistence/runtime integration. A hosted LangSmith platform is optional but distinct from the open source core. Not a coding workspace or sandbox.
- **Reusable implementation / Runium lesson:** Candidate only if Runium’s own agent workflow becomes multi-step/durable. Current Vibe Code proposals may not justify a graph orchestration dependency.
- **Evidence / confidence:** Official docs and repo support distinctions and license (**high**).

### Google Agent Development Kit

- **Product / official sources:** [ADK docs](https://google.github.io/adk-docs/), [Python repository](https://github.com/google/adk-python), [TypeScript repository](https://github.com/google/adk-js).
- **Repository / license:** Public ADK repositories; Python repository Apache-2.0. Check language-specific repository and integrations individually.
- **Capabilities and architecture:** Code-first framework for agents, tools, multi-agent composition, evaluation and deployment. Current docs describe function tools, callbacks/guardrails, MCP integration and sandbox options. Product materials list Python, TypeScript and additional language implementations.
- **Interaction and visual strengths:** Local development UI/debugging and structured agent definitions help expose orchestration to developers.
- **Limitations and infrastructure:** Vendor integrations and managed Vertex services are optional but create account, API and hosting dependencies. ADK does not automatically provide the workspace isolation required for executing arbitrary user project code.
- **Reusable implementation / Runium lesson:** Broader maintained comparison for code-first, multi-language agent orchestration. Evaluate only against concrete Vibe Code gaps, and avoid model/provider coupling in Runium’s public API.
- **Evidence / confidence:** Official docs and repository directly support toolkit scope and license (**high**).

### CrewAI

- **Product / official sources:** [CrewAI](https://www.crewai.com/), [docs](https://docs.crewai.com/), [repository](https://github.com/crewAIInc/crewAI).
- **Repository / license:** Public core repository, MIT. Hosted CrewAI platform/services have separate terms.
- **Capabilities and architecture:** Python framework separates role-oriented Crews from explicit event/state Flows; docs describe tools, memory, MCP/A2A support, human input and checkpointing.
- **Interaction and visual strengths:** Explicit named roles and workflow transitions can make a multi-step process understandable to an operator.
- **Limitations and infrastructure:** Python backend and model/tool services are required; a framework alone does not secure arbitrary code execution or provide a code editor. Agent delegation can add latency and cost without improving a simple single-agent workflow.
- **Reusable implementation / Runium lesson:** Include in a bounded orchestration comparison if user tasks require durable delegation or explicit flow state. Don't adopt “teams of agents” as a default product capability.
- **Evidence / confidence:** Official repository/docs support capability and license (**high**); vendor claims about developer adoption or performance are not independently validated.

### Model Context Protocol (MCP)

- **Product / official sources:** [MCP specification](https://modelcontextprotocol.io/specification/2026-07-28/architecture/index), [architecture docs](https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture), [protocol repositories](https://github.com/modelcontextprotocol).
- **Repository / license:** An open protocol/specification with multiple SDK repositories. Each SDK/server has its own license; there is no single “MCP library license.”
- **Capabilities and architecture:** Host coordinates one or more clients; each client connects to a server. Servers expose tools, resources and prompts over JSON-RPC transports, with capability discovery and authorization patterns in the protocol.
- **Interaction and visual strengths:** A common adapter boundary can make tools discoverable across clients without embedding one vendor’s integration model.
- **Limitations and infrastructure:** MCP standardizes message exchange, not safety, access review or isolation. Local servers can run processes; remote servers have credentials and network risk. Permission policies, authentication and tool confirmation remain host responsibilities.
- **Reusable implementation / Runium lesson:** Consider MCP as an optional interop edge for user-controlled tools, not as the core agent data model. Scope each server, expose requested permissions, and keep unsupported servers disabled or reviewable.
- **Evidence / confidence:** Current specification documents the architecture and primitives (**high**); the security posture of any server depends on that implementation.

## Interoperability principle

Keep a product-level agent contract that does not depend on one vendor SDK: task ID, project/revision identity, context attachments, status/progress events, proposed file mutations, command requests, permission decisions, cancellation, usage/error data and checkpoint references. Adapt this contract to MCP or an SDK where useful. UI clients should not receive provider secrets, and agents should not mutate the canonical project invisibly.
