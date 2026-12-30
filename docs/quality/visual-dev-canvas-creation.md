# Visual Dev canvas and creation campaign

## Baseline and scope

Fetched origin/main: 4ef3d1f (release 0.26.1 ancestor a08dff5).
The working branch contains unrelated local changes, which were preserved.
The original Market Opportunity Explorer project was not available as a
sanitized fixture. Its specific incident remains unverified.

The workspace previously preferred the first HTML file over the compiler's
configured preview document. It also required a selected container for insertion.
The fix aligns document preference with the shared preview, recovers invalid
document selections, preserves the sandbox, and reports preparation,
compilation, runtime and mapping failures separately. A rendered read-only
runtime tree is not a failed preview.

## Source and persistence

The Insert control creates semantic HTML, bounded SVG primitives and small
source native patterns. It supports document body and compatible selected
HTML/JSX placement, including click placement. A missing HTML document can be
created explicitly; existing documents are never replaced. Changes use the
existing revision check, checkpoint, awaited save and conditional undo.
Double-click static text to edit, Enter or blur to preview, Escape to cancel;
Apply and save commits it. Layer search and adjacent HTML sibling moves use
the same mapping and transaction boundaries.

For containers and basic shapes, dragging in placement mode previews a box
and writes width and height to the inserted element. Placement follows source
flow; the drag does not assign absolute coordinates.

Object outlines, layer hover highlighting, keyboard layer navigation,
parent selection and reveal help inspect the rendered structure. The inline
source pane edits the selected authored fragment beside the canvas. Drafts
are recovered from session storage after reload when available and remain
available on save failure; stale revisions reject saving. JSX edits
affect the definition and all rendered instances.

A rejected persistence callback does not acknowledge a save or add an undo
record. The shared binding rolls back only its own unchanged optimistic value.
Dynamic text, unsupported JSX structure and ambiguous source transformations
remain read only. Runtime state inside a rebuilt iframe may reset.

## Evidence

Local Chromium, 1440 × 900, disposable browser contexts:

- [Empty canvas](evidence/visual-dev-canvas/empty-canvas.png)
- [Insert menu](evidence/visual-dev-canvas/insert-menu.png)
- [Selected element and layout](evidence/visual-dev-canvas/selected-container-and-layout.png)
- [Dark canvas](evidence/visual-dev-canvas/dark-canvas.png)
- [Mobile viewport](evidence/visual-dev-canvas/responsive-canvas.png)
- [Object outlines](evidence/visual-dev-canvas/object-outlines.png)
- [Object source pane](evidence/visual-dev-canvas/object-source.png)
- [Failed preview](evidence/visual-dev-canvas/failed-preview.png)

Three local development benchmark trials: canvas ready 1312–1408 ms,
selection 51–73 ms, multi-selection 61–73 ms, zoom 19–21 ms, property preview
29–57 ms, persistence acknowledgement 67–124 ms. These include automation
overhead. Prior [core measurements](visual-dev-core-completion.md) used
different runs; they do not establish a controlled speed improvement.
Mapping 4,000 elements took 13 ms for HTML and 109 ms for JSX in this run.

## Remaining work

- Reproduce the original project with owner-provided sanitized source.
- Complete general reparenting, contextual layer menus, richer
  keyboard placement, responsive breakpoint editing and side-by-side previews.
- Verify failure recovery with real storage faults and concurrent tabs.
- Complete the full Vibe proposal and Git dogfood loop with an authorized
  provider and disposable repository.
- Obtain independent technical and visual reviews and verify the deployed
  release. Local automated accessibility checks are not independent review.
- No comprehensive Figma parity claim is made.

Verification: 31 focused unit tests and 15 local browser tests passed,
including light and dark accessibility checks. The production build passed;
four production-preview workflows passed. The public Vercel workspace
returned HTTP 200 and exposed Visual Dev, but this change has not been deployed.

The existing [acquisition review](../research/visual-dev-acquisition.md)
covers Moveable, Selecto, SVG.js and Paper.js. No competing editor model or
new dependency was adopted. Work is tracked in
[Visual Dev Parity](https://linear.app/agenticworkflow/project/visual-dev-parity-bc05d0e673e1),
RUN-19 through RUN-25. The bounded work completes the existing Visual Dev
workflow under the feature freeze; advanced vector editing and collaboration
remain deferred.

## Release follow-up

The initial canvas work shipped in 0.27.0. Follow-up changes align the initial
document with the shared preview, recover the preferred document after
hydration, and keep SVG assets from displacing a source application. Frame,
Text and Rectangle tools now support direct placement on an empty HTML canvas.
Frame creates a padded semantic section in normal document flow.

The browser assignment creates a header, navigation, hero, feature grid,
footer and dashboard card, switches to mobile and verifies the saved result
after reload. See [frame placement](evidence/visual-dev-canvas/frame-placement.png)
and [mobile assignment](evidence/visual-dev-canvas/design-assignment-mobile.png).
The assignment uses disposable local projects. It does not verify an external
AI provider or a live Git push.

The focused browser suite passed 17 tests before the added assignment, which
also passed on its own. The full unit suite passed 669 tests with one skipped.
The production build and TypeScript checks passed. Independent professional
visual and technical reviews remain outstanding. The original reported project
and full responsive breakpoint editing remain unverified.
