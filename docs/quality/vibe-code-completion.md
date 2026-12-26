# Vibe Code completion campaign

Baseline: origin/main f89c4a3 (0.7.0). Scope follows the completion campaign. Levels describe evidence available here, with L4 reserved for representative Dogfood and L5 for professionally refined ordinary use. Browser provider fixtures are not live provider verification.

| Capability | Implementation and reference behavior | Remaining deficiency / dependency | Acceptance | Evidence | Status |
| --- | --- | --- | --- | --- | --- |
| Task and thread navigation | Group existing conversations under editable tasks, with archive, delete and search | Generation remains sequential, while navigation stays available | Create, rename, switch, persist without deleting files | vibe-tasks.spec.ts | L3 |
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
- A bounded Runium source import was reviewed and edited using a provider fixture. Full-repository agent Dogfood and independent visual review remain necessary before claiming L4 or L5 across the workspace.

## Verification and release

See [the verification record](vibe-completion-verification.md) for commands, measurements, evidence and release status. Do not infer deployment readiness from a build or tag alone.
