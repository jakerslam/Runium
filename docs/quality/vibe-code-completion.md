# Vibe Code completion campaign

Baseline: origin/main f89c4a3 (0.7.0). Scope follows the completion campaign. Levels describe evidence available here, with L4 reserved for representative Dogfood and L5 for professionally refined ordinary use. Browser provider fixtures are not live provider verification.

| Capability | Implementation and reference behavior | Remaining deficiency / dependency | Acceptance | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| Task and thread navigation | Group existing conversations under Development Coordination tasks, with archive, delete and search | Generation remains sequential, while navigation stays available | Create, rename, switch, persist without deleting files | vibe-tasks.spec.ts | L3 |
| Thread state | Independent drafts, proposals, selected context and provider preferences | Provider credentials remain session-only | Switch and reload without transferring state | vibe-tasks.spec.ts, vibe-project-drafts.spec.ts | L3 |
| Shared context | User-selected findings with source thread and task objective | Independent review quality remains unverified | Share and remove findings explicitly; avoid whole histories | vibe-tasks.spec.ts | L3 for sharing |
| Conversation and composer | Markdown, code copying, multiline input, attachments, stop | Representative long-session Dogfood | Preserve drafts and scrolling | vibe-composer-craft.spec.ts, vibe-craftsmanship.spec.ts | L3 |
| Recovery | Persist active conversation and distinguish interrupted generation | Provider resumption unavailable | Reload never claims an interrupted request resumed | implementation review | L2 |
| Review and changes | Existing proposals, checkpoint and stale-source checks | Live local edit verified; hosted edits unverified | Reject stale or protected edits and require approval | codeStudioVibePresentation.test.ts, vibe-craftsmanship.spec.ts | L3 |
| Inspection | Shared preview, source, terminal, progress and changes | Full-repository agent Dogfood outstanding | Preserve mounted preview and project state | vibe-craftsmanship.spec.ts | L3 |
| Provider and tools | Streaming API and local model, bounded read-only browser commands | Live credentials and model-specific tool support | Genuine response and reviewed edit | deterministic HTTP fixtures only | L3 fixtures and local live edit |
| Cross-view continuity | Existing shared project and mounted workspace | Extended project Dogfood outstanding | Switch views while generating and reviewing | vibe-craftsmanship.spec.ts | L3 |
| Accessibility and themes | Labels, focus, keyboard resizing, responsive panels, Light and Dark | Independent assistive-technology review outstanding | Keyboard and responsive behavioral checks | mobile-vibe-controls.spec.ts, vibe-composer-craft.spec.ts | L3 plus automated axe checks |
| Performance | Browser timing fixture | Device-dependent memory and sustained-load measurements outstanding | Measure navigation and long response | vibe-performance.spec.ts | L2 |
| Collaboration isolation | Existing sequential execution and reviewed proposals | Concurrent writers require isolated worktrees or snapshots and explicit integration | Preserve user changes and detect conflicts before application | existing stale-source checks | L2; concurrent writes deferred |

## Integration compatibility

| Connection | Authentication | Streaming and models | Files and commands | Cancellation and resumption |
| --- | --- | --- | --- | --- |
| OpenAI, Gemini, Ollama Cloud | User API key, session-only | Catalog discovery and streaming via existing API; capabilities vary by model | Explicit safe context, reviewed proposals, bounded browser commands | Abort supported; no session resumption |
| Local Ollama | Paired Runium Companion | Discovery and local streaming | Explicit attached context and reviewed text proposals; no terminal actions | Abort supported; no session resumption |
| External MCP agent | Existing authorized connection | Separate agent protocol | Permission-scoped tools through companion | Depends on client; no interchangeable chat API |

## Replacement blockers

- Hosted provider workflow requires an authorized credential and reachable model. Local qwen3.5:4b completed a bounded live edit. Fixture success cannot establish hosted readiness.
- Concurrent autonomous writes require isolated workspaces, base revisions, conflict detection and explicit integration. Existing proposals retain user changes and approval checks. Unrestricted writes and autonomous merges remain outside this campaign.
- A bounded Runium source import was reviewed and edited using a provider fixture. A live bounded Runium TSX edit passed a syntax-tree comparison. Full-repository agent Dogfood and independent visual review remain necessary before claiming L4 or L5 across the workspace.

## Verification and release

See [the verification record](vibe-completion-verification.md) for commands, measurements, evidence and release status. Do not infer deployment readiness from a build or tag alone.

## Replacement blocker register

| Blocker | Reproduction and impact | Root cause | Required capability and correction | Verification | Status |
| --- | --- | --- | --- | --- | --- |
| Hosted live editing | Connect a hosted model and request an edit. Without a usable credential the workflow cannot be verified. | Provider authentication and model availability are external. | Run the existing connection and review workflow with authorized credentials. | Hosted HTTP fixtures pass; no live hosted request was made. | Externally blocked |
| Concurrent autonomous writes | Two agents propose edits to the same file. Applying stale work must not overwrite a developer's changes. | The browser workspace has no independent writable worktree per agent. | Keep sequential execution and stale-source checks. Separate snapshots and explicit integration are needed for concurrent writers. | Review and stale-source unit and browser tests. | Deferred by authorization boundary |
| Full repository execution | Import Runium source and attempt to run the entire application in the browser. | Browser preview cannot execute every native Node service and is subject to source limits. | Use the existing local development environment for full builds. Improve bounded import and inspection where supported. | Bounded source import, review and cross-view editing pass. Full application execution through the browser remains unverified. | Deferred by runtime boundary; full-repository execution unverified |
| Browser release failures | Run the full acceptance suite on the release candidate. Existing failures affect workspace navigation and layout. | Multiple shared workbench regressions and stale assertions were observed on clean main. | Coordinate fixes through the workspace and navigation PRs and rerun the full suite. | The integrated browser and visual replay workflows passed, followed by the main-branch browser workflow. | Resolved |

## Provider capability details

| Integration | Models and streaming | Tools and file access | Edits and commands | Cancellation and recovery |
| --- | --- | --- | --- | --- |
| OpenAI, Gemini, Ollama Cloud | Catalog discovery and streaming through existing adapters. Hosted model availability depends on credentials. | Explicitly selected safe file contents. Read-only browser commands are bounded by the selected context or project access. | Text proposals require review and stale-source validation. No native shell access. | Abort supported. No provider-side session resumption. |
| Local Ollama | Paired companion discovers verified local models. Streaming verified with qwen3.5:4b. | Explicit safe context through the paired bridge. | Structured responses for direct edit requests, followed by ordinary review. No terminal tool through the local inference adapter. | Abort supported. Interrupted conversations remain visible. |
| External MCP agent | Existing separately paired agent connection. | Permission-scoped companion tools. | Capabilities depend on the client and granted permissions. External pairing does not enable the Vibe model chat API. | Client-dependent. |

## Dogfood coverage

The isolated Runium source import test uses `src/runtime/codeStudioDiff.ts`, a deterministic provider response, review, acceptance and cross-view inspection. It does not establish full repository execution or live hosted editing. The separate live Ollama test exercises an isolated HTML edit. Opt-in browser tests also imported tracked source from PsychMap, Namespace Analyzer and Lyceum, attached it, reviewed a fixture-generated annotation and verified the accepted content in Source. These tests do not run the full applications or verify live model reasoning. Quark-LM and HexLand were not available in the local project directory.


## Task coordination

Vibe uses the browser-local Development Coordination provider for task creation, updates, archival and deletion. Existing Vibe task IDs are migrated once so their thread links survive. Conversation-specific findings and preferences remain in Vibe storage. Shared task criteria and the base revision are included when available. GitHub-backed coordination remains read-only in this workflow.

## Release outcome

PR #182 merged as `6d0d05f`. The subsequent main commit `f61ed4e` passed the release workflow, including browser tests, and deployed successfully to GitHub Pages. Vercel reported its build rate limit for the merged commit, so Vercel production remains externally blocked. The local live model verified a bounded source-edit workflow. Full application execution inside the browser remains outside the current runtime boundary.
