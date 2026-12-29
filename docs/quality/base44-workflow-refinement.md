# Base44 workflow refinement

## Baseline and decisions

Initial checkout: `fb2832d` (Protheus branding, PR 266), based on main `65248f5`. PR 266 was merged after its checks passed; the feature branch was fast forwarded to `8592534`, including the MCP text replacement work and release 0.21.0. See the [competitive assessment](../research/base44-competitive-assessment.md) for the evidence matrix and deferred work.

Existing architecture supplied local projects, independent views, optional identity, source and Git durability, agent permissions, MCP, coordination and conversation history. Visual Dev foundations remain separate. The existing visual and release reports are linked in the assessment. We reused those contracts rather than adding a session database, automation engine or cloud runtime.

## Delivered

- Workspace search over local navigation metadata and previously loaded GitHub PRs, with keyboard navigation, settings and project actions. Editor shortcuts retain priority.
- Optional Vibe session overview and draft handoff to resume existing conversations. Groups reflect local activity and linked task records.
- Repository Insights with explicit loading, UTC ranges, merged PR counts, median duration and a partial history indicator.
- Merge queue review handoff to a matching local project, with the observed PR head and a draft requiring user submission.
- Functional application starters, grouped separately from technology starters.
- Private feedback screenshot selection, paste and drop with preview and removal. One PNG or JPEG, up to 1 MB; header, dimensions and size validated on both sides. Diagnostics remain opt in.
- Clearer MCP connection wording. Managed connector catalogs, scheduling, messaging and shared cloud execution are deferred.

## Evidence

Actual rendered screenshots are in [the evidence directory](evidence/base44-workflow-refinement/). Home and feedback before/after use the baseline and updated builds at 1440 × 900. Search and Vibe overview show light and dark; search also has a 390 × 844 capture. The Insights capture uses the public Runium repository. The overview capture uses a disposable browser context. Owner concepts are separately labeled in [design evidence](../design/evidence/base44-workflow-reference/); they are not product screenshots or evidence of Base44 behavior.

## Data validation and dogfood

The browser loaded `jakerslam/Runium` through Development → GitHub → Load → Insights. The UI reported 201 merged PRs and a 0.3 hour median for the seven day window. An independent read of the GitHub API returned the same count and median from 264 closed records. Counts will change over time. No private token was supplied.

Search, settings navigation, new project creation, Vibe draft resume, starter interactions at narrow width and feedback paste/drop were exercised in disposable browser contexts. Feedback requests were intercepted in tests; no production feedback was submitted. A disposable browser replay created the Task manager starter, prepared a Vibe draft, returned to Home, searched Projects and reopened the project: 9 clicks, 3.36 seconds total, 376 ms from opening search to the result. This is one local run, not a general performance benchmark. The search index is loaded on demand and bounds concurrent local thread reads to six. Search results are capped at 60; source files and message bodies are not indexed. No representative large workspace latency benchmark has been established.

## Independent review

The separate research reviewer inspected the integrated changes and reported missing PR and action navigation, settings focus handling, and an editor shortcut conflict. The changes were corrected and search browser checks replayed. The reviewer also verified all three starter interactions at 390 pixels. The reviewer contributed starter code, so this review is independent of the search implementation but is not independent verification of the starter implementation. A second review identified checkout mismatch risk, partial metric labeling, zero-count chart bars, pagination consistency and untrusted PR titles. The handoff now warns about revision mismatch and omits the title; partial metrics and zero days are labeled accurately. GitHub pagination can still change during observation. Feedback image checks validate headers and dimensions, not full image decoding.

## Release validation

TypeScript, production build, health checks, file-size ratchet and unit suite passed (612 tests, 1 skipped). The first full browser run exposed a stale saved indicator and a search accessibility violation. The editor now marks edits as saving immediately; the search trigger uses its visible label and no conflicting shortcut text. The autosave regression passed five repeats before and three after strengthening the assertion; the Home accessibility check passed after the fix. The Insights browser regression also passed. See the release PR checks for the final integrated commit. The application remains local first; GitHub PR handoffs require a matching linked project. Search only includes PRs in the most recently loaded snapshot. Authenticated competitor behavior, managed connectors and cross-device collaboration were not verified or implemented.
