# Vibe Code integration

Vibe Code is the third workspace view over the active project. It does not create an AI-owned copy. The Source surface uses the same file model and editor, Preview uses Runium's existing preview surface, and accepted changes pass through the existing project update and snapshot functions.

## Provider boundary

The browser checks same-origin `GET /api/vibe` for a boolean configuration status and the allowed model names. It never receives the key. Requests go to same-origin `POST /api/vibe`; the Vercel function keeps `OPENAI_API_KEY` on the server, validates the model and bounded text payload, rate-limits requests by client IP, requests an OpenAI stream, and relays text/usage frames. The browser can cancel the request. A missing server secret produces a visible configuration state and error.

Runium does not ask the developer to paste an OpenAI secret into the browser. OpenAI explicitly says API keys must not be deployed in browsers or mobile apps and recommends routing requests through a backend server ([API key safety](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)). The hosted connection requires `OPENAI_API_KEY` to be set as a Vercel server environment secret. No such value was present in this workspace, and no live-provider request was made.

The provider boundary currently has one adapter (OpenAI Chat Completions streaming) and three allowed models. Adding another provider should extend the server adapter and model list; it must not move provider credentials into browser storage, project data, logs, or source.

## Proposal contract

The assistant may return a JSON `changes` array with validated operations:

- `write`: create a file or replace its complete content.
- `delete`: remove a file.
- `rename`: move a file to a distinct safe path.
- `package-add` / `package-remove`: update the project's browser dependency list.

Each change can be reviewed independently or accepted as a group. Before acceptance, Runium compares both file existence and content with the proposal baseline (or checks dependency state), checks rename collisions, and saves a recovery snapshot. The browser applies a proposal only through the shared project update path. This prevents stale proposals from overwriting manual edits.

Conversations, drafts, and the desktop panel preference are stored per project in browser local storage. Context begins with the active safe text file and expands only when the developer selects files, folders, an editor selection, or diagnostics. Credential paths, likely inline secrets, binary assets, data URLs, and oversized files are not sent as file contents. The composer shows selected references and an approximate token count. API keys, provider environment values, and request credentials are not stored there. Usage text is shown when the provider returns token counts.

Agent activity names only actions Runium can observe: request submission, context included in the request, provider response lifecycle, and proposal application or rejection. It does not claim file reads, builds, or tests that the current provider adapter does not perform.

## Design review

The references below were checked for product interaction patterns in December 2026. They informed the interaction model; Runium keeps its own colors, labels, and three-view architecture.

| Product | Observed pattern | Runium decision |
|---|---|---|
| [Cursor](https://cursor.com/changelog/page/16) | Dedicated history access, file context, and a review changes entry at the end of an agent turn | Compact history button and a persistent Changes surface |
| [Codex](https://openai.com/index/introducing-the-codex-app/) | Project threads, in-thread diffs, and a direct path from diff review back to the editor | Keep source and review adjacent to the active conversation |
| [Claude Code desktop](https://www.anthropic.com/news/claude-opus-4-5) | Separate sessions support focused work without conflating their context | Give each project conversation its own local history |
| [Lovable](https://docs.lovable.dev/features/chats) | Context is attached from the composer; preview and follow-up work remain connected | Put context and model controls with the prompt; preserve the shared project preview |
| [Bolt](https://support.bolt.new/prompting/prompting-effectively) | Explicit project context, code view, and a visible preview refine the same artifact | Show the files sent and retain editable Source beside Preview |
| [v0](https://api2.v0.dev/docs/quickstart) | Code view and line selection can feed the next prompt | Support an explicit current editor selection attachment |
| [Replit Agent](https://docs.replit.com/learn/build-with-agent) | Add context, inspect the preview, and use checkpoints for recovery | Show context size and save a recovery checkpoint before applying proposals |

The chosen header keeps the conversation title at left and history, new conversation, actions, and collapse at right. Provider/model controls live in the composer. Enter sends and Shift+Enter adds a line. The attachment picker searches files and folders and exposes the exact selected references. The development surface remains Preview, Source, and Changes; on phones the user switches between Chat and one development surface.

## Visual evidence and assessment

The baseline captures in [vibe-after-1440.png](evidence/vibe-after-1440.png) and [vibe-after-390.png](evidence/vibe-after-390.png) show the previous provider row, broad file context, and stacked mobile layout. The updated renderings below were captured in Chromium after the implementation and reviewed at desktop and mobile sizes. The screenshots that show “OpenAI connected” use deterministic browser fixtures; they are not live provider evidence.

- [Composer tournament](evidence/vibe-code-composer-tournament.png): A, the integrated composer, won over a detached provider row and an expanded context-first composer. It keeps model choice and attachment access adjacent to the prompt without taking another permanent header row.
- [MarketDemand desktop](evidence/vibe-code-marketdemand-1440.png) and [mobile](evidence/vibe-code-marketdemand-390.png): a useful pricing planner accepted as a three-file proposal, then exercised in Preview at both widths.
- [Change review](evidence/vibe-code-review-1280.png): per-file line diff, additions/removals, and accept/reject controls.
- [History popover](evidence/vibe-code-history-1280.png) and [context picker](evidence/vibe-code-context-picker-1280.png): searchable conversation list and explicit safe-file selection with an approximate token count.
- [Mobile conversation](evidence/vibe-code-chat-390.png), [mobile keyboard viewport](evidence/vibe-code-mobile-keyboard-390.png), and [collapsed desktop panel](evidence/vibe-code-collapsed-1440.png): surface switching, visible composer at a reduced 540px viewport, and persistent collapse/restore.

The layout test measured the Vibe container at 390, 768, 1024, 1280, 1440, and 1920 CSS pixels and at 110% zoom, with no horizontal overflow or children outside the workspace bounds. It also checked composer visibility at a reduced 540px mobile viewport, panel resizing by keyboard, and collapse persistence after reload. The screenshots show no left-edge clipping. A real mobile operating-system keyboard was not available in this browser harness, so the keyboard check validates a reduced visual viewport and composer bounds.

| Dimension | Assessment | Evidence and limit |
|---|---:|---|
| Visual professionalism | 8.8/10 | Desktop and mobile renderings share compact spacing, quiet borders, and a restrained blue accent; the main app toolbar still has denser controls than the Vibe surface. |
| Conversation usability | 8.7/10 | History search, new conversation, draft persistence, and intentional scrolling are exercised in browser workflows. Live conversations remain unverified. |
| Composer design | 8.8/10 | The selected tournament layout integrates model, context, send/stop, multiline input, and keyboard guidance. |
| Context management | 8.8/10 | Search, safe-file selection, removable chips, selection/diagnostics affordances, and token estimate are visible; provider transmission is still gated on a real credential. |
| Control consistency | 8.5/10 | Shared project controls and the three-view switcher remain available; Runium’s global toolbar has older styling than the refined Vibe composer. |
| Iconography | 8.5/10 | Familiar history, attach, send, activity, and diff icons have accessible labels; some legacy workspace controls retain text or mixed sizing. |
| Change review | 8.8/10 | Unified line diff, per-file and grouped actions, snapshots, and manual-edit conflict protection passed deterministic workflows. |
| Workspace manipulation | 9.0/10 | Resize, keyboard adjustment, collapse/restore, persistence, and high-cycle view/resize/menu/maximize stress checks passed. |
| Responsive behavior | 8.5/10 | Six viewport widths plus 110% zoom passed geometry checks; native keyboard appearance and live provider loading remain outside this harness. |
| Interaction fidelity | 8.8/10 | Deterministic browser tests cover model selection, unavailable provider, failure/retry, stop, history, context, change review, project continuity, and preview. A live OpenAI response was not tested. |

The evidence supports a strong refinement, but the 9/10 goal is not claimed across the board. The remaining gap is mostly in polishing older global controls and gaining a real provider/real-device pass.

## Verification status

- TypeScript check passed; Vitest passed 69 files and 305 tests; the production Vite build completed.
- Playwright passed 77 browser tests, with one GitHub-authenticated real-Git test skipped. Vibe coverage includes deterministic streaming/error/retry, file edits and stale-conflict protection, rename/delete/dependency changes, history, cancellation, project continuity, the MarketDemand workflow, six widths, zoom, and resize/collapse persistence.
- Live streaming, returned usage metadata, and cancellation against a real authorized OpenAI key remain unverified because no `OPENAI_API_KEY` is configured in this workspace.
