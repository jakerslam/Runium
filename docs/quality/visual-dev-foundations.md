# Visual Dev foundations campaign

## Outcome

The hidden HTML/CSS slice edits the same project files used by the workbench.
No fourth view, native permission, visual document store or public mutation
endpoint was added. See [architecture](../architecture/visual-dev-foundations.md)
and [acquisition decisions](../research/visual-dev-acquisition.md).

## Baseline and coordination

Baseline: main at `97a3c31` (Git durability merge). Existing preview inspection
returned runtime details without source ownership; compiler maps addressed
script locations, not arbitrary DOM nodes. Existing project persistence,
revision hashing, file identity and conditional undo provide the foundation.
PRs #253 (agent collaboration) and #254 (cross-view craftsmanship) were
checked for overlap. Their file lists did not include the new adapter or
`src/main.tsx`. #254 merged during the campaign; this branch was rebased onto
`df0c6eb`. No agent or MCP mutation interface was duplicated.

The browser audit found a Git regression in this baseline: the caller still
called LightningFS `flush()` on the copy-on-write filesystem. Source Control
initialization failed before commit acknowledgement. The obsolete calls were
removed independently in main by commit `9a81b3b`; the existing outer
transaction remains the durability boundary. This branch uses that fix.
The [incident register](durability-incidents.md) records the finding.

## Implemented slice

Run `pnpm dev` and open `/__visual-dev` in a development build. Create a
disposable Website starter, enable design mode and select a heading. Plan a
text edit or explicitly acknowledge the shared heading rule for a font size
edit. Review the operation, apply and wait for the saved status. Cancel
restores the temporary preview. Undo and redo use conditional file reversal.
The Pro Dev link opens the saved project. The source editor in the harness
also exercises ordinary edits in the opposite direction. Production builds do
not expose this route.

## Verification

- Focused tests cover source offsets, Unicode, entities, duplicate attributes,
  collisions, stale references, overlap, shared rule acknowledgement, CSS
  fidelity, attribute changes, bounded duplication, failed persistence,
  undo/redo conflicts, generated fixtures, source ZIP and generated page
  exports. Dynamic elements have no editable mapping.
- The browser slice exercises selection, source planning, durable save,
  immediate reload, CSS changes, undo, manual source changes, dynamic
  read-only selection and opening the Pro Dev editor.
- Production build output was searched for the visual attribute, bridge
  messages and harness label; none were present.
- Full unit suite: 135 files passed, 1 skipped; 581 tests passed, 1 skipped.
- Production build passed. Focused Chromium run: 15 passed, 3 optional
  durability benchmarks skipped. Includes the hidden slice and Git durability,
  immediate reload, failure injection, cross-tab conflicts and native export.
- Initial development-server runs encountered Vite dependency reloads and
  exposed the baseline Git flush defect. The final run used the corrected
  worktree and an explicitly started server.
- Six additional production-preview smoke checks passed. CI also exposed a
  stale immediate-reload assertion expecting a commit status without its
  saved-locally suffix. The assertion now waits for the full acknowledgement;
  its production-preview rerun passed.

## Measurements

[Mapping measurements](evidence/visual-dev-foundations/mapping-performance.json)
record 30 map and planning samples, 10,000 lookup samples and 1,000 apply
samples on Node 24 / macOS arm64 with 500 elements. The heap figure is a single
process reading, not a memory growth measurement. Run
`node scripts/measure-visual-dev.mjs` to repeat.

[Browser measurements](evidence/visual-dev-foundations/browser-performance.json)
are one sample each on Chromium at 1280 × 900 using the Website starter.
They include automation and waiting, so they are not pointer latency
measurements. The [harness screenshot](evidence/visual-dev-foundations/hidden-harness.png)
shows a selected heading and temporary edit. Run
`node scripts/measure-visual-browser.mjs` to regenerate the evidence.

## Security and recovery

The iframe remains opaque and can only report observations. Host validation
checks window, session, build, bounded payload and mapped tag. A preview can
forge its own observation or clone instrumentation; it cannot save source.
Explicit host planning rechecks the project revision and source. The save
uses the shared storage transaction with a baseline. Failures leave the
operation unacknowledged; conflicting undo does not overwrite newer files.
A user should reload and reselect after a conflict. No native access is enabled.

## Independent review

Outstanding: a separate reviewer should examine source identity, CSS ownership,
sandbox messages, storage conflict handling and undo, then independently run
the harness. Automated browser and unit checks are not independent review.

## Limits and next steps

The slice targets explicit static HTML and explicitly selected top-level CSS
rules. It does not establish the winning cascade, edit inherited styles,
resolve CSS variables, map dynamic JSX, or move arbitrary elements. Temporary
CSS preview affects the selected element; an acknowledged shared source edit
can affect other elements. Runtime layers, alignment guides, zoom transforms,
large project caching, pointer latency and memory growth need further work.
The harness uses the shared storage API; production integration must connect
the workbench save queue, checkpoints and view lifecycle before launch.

Next: independently review the trust and durability boundaries; add explicit
style provenance and inline/media rule support; measure large projects and
interaction cancellation; integrate shared operation history and source
navigation; build the accessible Layers, Canvas and Properties interface behind
a gated view loader. Evaluate JSX and token adapters separately. Public launch
requires its own acceptance decision.
