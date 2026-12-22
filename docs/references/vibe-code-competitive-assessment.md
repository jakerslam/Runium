# Vibe Code competitive workflow assessment

Prepared 2026-12-22. This is a review of public product documentation and documented capabilities. No authenticated competitor application was used, so the table distinguishes publisher claims from workflows directly replayed in Runium. Links are to each publisher's own docs or changelog.

## Reference set and evidence boundary

| Product | Public source reviewed | What that source supports | Evidence type |
| --- | --- | --- | --- |
| Lovable | [Chats](https://docs.lovable.dev/features/chats) | Project-linked chats, prompt context attachment, preview, draft and history concepts | Official product documentation; no signed-in application replay |
| Bolt | [Release notes](https://support.bolt.new/release-notes), [Plan Mode](https://bolt.new/blog/bolt-new-plan-mode) | Published model/agent changes, custom MCP connectors, planning before build | Official support and publisher blog; product claims |
| Replit | [Agent overview](https://docs.replit.com/features/agent/overview), [Agent modes](https://docs.replit.com/features/agent/agent-modes), [Build with Agent](https://docs.replit.com/learn/build-with-agent) | Plans, model tiers, checkpoints, context and review practices | Official product documentation; no signed-in application replay |
| Cursor | [0.49 changelog](https://cursor.com/changelog/0-49) | Version-specific history, diff review and terminal controls | Official historical changelog; not evidence that labels or behavior are unchanged today |
| OpenAI Codex | [Codex app announcement](https://openai.com/index/introducing-the-codex-app/), [Codex as a platform](https://developers.openai.com/blog/codex-as-a-platform) | Project threads, diffs, workspaces, task/turn/event concepts and approval handling | Official product material; no independent or signed-in UI test |
| Claude Code | [How Claude Code works](https://code.claude.com/docs/en/how-claude-code-works), [Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web) | Session continuity, snapshots, permission modes, review and remote-session concepts | Official documentation; not a direct comparison of a common task |
| OpenHands | [Repository](https://github.com/OpenHands/OpenHands), [Agent Canvas backends](https://docs.openhands.dev/openhands/usage/agent-canvas/backends), [LLM profiles](https://docs.openhands.dev/openhands/usage/settings/llm-settings#llm-profiles) | Multiple deployment/runtime backends, conversation state and configurable model profiles | Official project docs and README; no hosted deployment or agent execution tested |

These sources are useful for interaction requirements, not comparative task-time evidence. No statement below treats documentation as a live feature test. Existing Runium captures are local rendered UI and deterministic fixtures, not competitor product screenshots.

### Captured public reference pages

Three publicly accessible publisher pages were captured at 1440×900. These are screenshots of documentation/blog pages with embedded product explanations, not authenticated product UIs or independent feature verifications.

| Capture | Source | Use |
| --- | --- | --- |
| [Lovable Chats documentation](evidence/lovable-chats-docs-1440.png) | [docs.lovable.dev/features/chats](https://docs.lovable.dev/features/chats) | Publisher overview of chat/context and project handoff |
| [Bolt Plan Mode article](evidence/bolt-plan-mode-docs-1440.png) | [bolt.new/blog/bolt-new-plan-mode](https://bolt.new/blog/bolt-new-plan-mode) | Publisher description of planning before build |
| [Replit Agent Modes documentation](evidence/replit-agent-modes-docs-1440.png) | [docs.replit.com/features/agent/agent-modes](https://docs.replit.com/features/agent/agent-modes) | Publisher overview of model/agent mode choices |

## Workflow comparison

| Workflow area | Documented reference pattern | Runium evidence and current boundary |
| --- | --- | --- |
| Conversation and recovery | Product docs describe project chats, session history, checkpoints and snapshots in different combinations. | Runium stores separate project-scoped threads/drafts, supports history/new conversation and restores draft text. Project-switch tests verify draft isolation. Browser reload clears the provider key but retains the conversation draft. |
| Prompt and context | Lovable/Replit docs describe adding context; Cursor and Codex materials describe source-aware work and review. | The composer supports multiline prompts and explicit safe file, folder, editor-selection and diagnostic references. Selected context is shown before transmission. Protected paths, likely inline credentials, binary/data URLs and oversized files are filtered. |
| Provider/model choice | Public docs describe choices at different levels (provider, model tier, or agent mode); those descriptions are not directly equivalent. | OpenAI and Ollama Cloud are selectable. Model IDs are loaded from the selected provider. Runium does not infer tools, image input, context size, reasoning features or price from model IDs. |
| Streaming and activity | Agent products document incremental responses, plans or tool activity. Documentation does not prove how every failure behaves. | Text streams through a same-origin relay. Activity shows only request/context/provider/proposal operations Runium observes. Stop removes the incomplete turn and restores the prompt; failed requests remove the pair and keep retry text. |
| File changes | Reference products describe edits, agent changes, project builds or generated files with product-specific permission models. | The provider has no file/tool access. It returns validated proposals for write, delete, rename and package changes. The user sees a diff and chooses accept/reject. “Accept all” preflights all proposals and applies them in one project update after one checkpoint. |
| Preview and source | Lovable, Bolt and Replit docs emphasize preview/build loops; coding tools document source and diff review. | Preview, Source and Changes remain surfaces over the same active Runium project. Existing local fixtures verify a 3-file MarketDemand project in desktop/mobile preview and cross-view edits. No live model-authored run is claimed. |
| Cancellation and stale edits | Docs across products discuss checkpoints, sessions or review; implementation details differ. | Tests cover cancellation, retry, manual edits during a pending proposal, stale conflicts, project switching and a whole-batch preflight. The real provider/network path remains unverified without a user-side key test. |
| Responsive behavior | Public product docs seldom establish mobile task quality. | Local Chromium geometry checks cover 390, 768, 1024, 1280, 1440 and 1920 CSS px, 110% zoom and reduced mobile visual height. A physical keyboard/touch-device pass remains open. |

## Layout tournament

Candidates were compared against Runium's existing shared-project architecture using the same 1–10 rubric. These are design judgments, not user-study results or competitor task-time measurements. A higher number indicates a better fit for this workspace and its current capabilities.

| Candidate | Summary | Visual craft | Learnability | Efficiency | Information fit | Preview room | Review clarity | Responsive fit | Runium fit | Total / 80 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A — conversational | Persistent chat with preview first; source and changes are secondary | 8 | 9 | 8 | 7 | 9 | 7 | 8 | 9 | 65 |
| B — engineering workspace | Source, diagnostics and detailed change controls take more persistent space | 8 | 6 | 8 | 9 | 5 | 9 | 5 | 7 | 57 |
| C — adaptive hybrid | Conversation plus switchable Preview, Source and Changes on one shared project | 9 | 8 | 9 | 8 | 8 | 9 | 8 | 9 | 68 |

Candidate C is selected. It retains the prompt and review lifecycle while allowing users to expose source or preview when needed, without adding permanent panels. Its evidence is the rendered [composer tournament](../design/evidence/vibe-code-composer-tournament.png), [change review](../design/evidence/vibe-code-review-1280.png), [context picker](../design/evidence/vibe-code-context-picker-1280.png), and [mobile conversation](../design/evidence/vibe-code-chat-390.png). The screenshots come from the Runium implementation. Provider states in fixture captures are synthetic.

## Product decision

Keep Runium's own shared-project interaction model: settings live in an app-owned modal, model/provider lists use Runium dropdowns, conversation and development surfaces stay connected, and every proposed mutation has a user review boundary. The point of comparison is workflow completeness and clarity; this is not a claim of parity with any referenced product.

See [Vibe Code design evidence](../design/vibe-code.md), [provider integration](../roadmap/vibe-provider-integration.md), and [security review](../security/vibe-code-security-review.md).
