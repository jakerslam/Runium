# Visual Dev core completion

## Baseline

Campaign baseline: v0.25.0, main fc1980c747c16297184415fc1773be1c6ed1b40e. Previous audit reported 617 unit passes / 1 skip and 364 browser passes / 26 skips. These are historical numbers, not results of this checkout.

## Design and acquisition

Keep the existing sandboxed source-native architecture. Evaluated Selecto and Moveable (MIT, selection and manipulation), SVG.js (MIT, SVG manipulation), and Babel parser (MIT, JSX syntax and source offsets). Paper.js, Fabric.js and Konva offer canvas scene models but would add a competing document representation. The implementation uses browser geometry and bounded source operations; the Babel parser is loaded on demand. Third-party interaction libraries were not adopted because iframe isolation and source ownership still require a bridge. Bundle and performance conclusions require measurement, not library marketing claims.

## Source behavior

HTML is mapped with source locations. Supported SVG attributes are edited in place. Shapes insert authored SVG. JSX uses temporary parser-based instrumentation and edits native element literals or static style objects; expressions and spreads are read only. Repeated instances have separate runtime selection identities but share source ownership. Source changes are revision checked and persisted as one operation; undo rejects conflicting changes. Shared rules, JSX definitions and structural edits require confirmation. Inline deterministic edits use Apply without a second dialog.

## Verification

See the release evidence below. Independent technical review identified SVG attribute casing, repeated instance selection and Escape handling; fixes are covered by source and interaction work. Independent visual review was limited to static styling inspection; rendered review remains an owner acceptance item until recorded.

## Remaining limits

Complex layout, transforms, dynamic expressions, arbitrary selectors and nested conditional CSS remain read only. Media rules are explicitly selected and shared. No claim of comprehensive Figma parity or preservation of live React state after recompilation. Responsive resizing must preserve authored units. Native execution remains private.

## Rendered evidence and review

[Studio Atlas, light desktop](evidence/visual-dev-core/studio-atlas-light.png) is a rendered screenshot of the selected heading. Independent technical review identified instance identity, SVG casing and Escape cancellation defects. The corrections are included. Independent visual review of the final light desktop image found clear hierarchy, improved value legibility and a density tradeoff; dark and narrow visual review remain open. Automated accessibility checks cover light and dark.

## Local verification

- Typecheck passed.
- Unit suite: 631 passed, 1 skipped.
- Visual Dev browser suite: 10 passed.
- File-size ratchet passed.
- Integrated browser suite and release deployment: see final release evidence when available.

## Design tournament

Rendered Studio Atlas at 1440 × 900 with the same heading selected:

| Direction | Layout / typography section height | Decision |
| --- | --- | --- |
| [Stacked](evidence/visual-dev-core/inspector-stacked.png) | 376 / 492 px | Clear, but too much scrolling. |
| [Two columns](evidence/visual-dev-core/inspector-two-column.png) | 232 / 310 px | Dense, but wrapped labels and values. |
| [Compact](evidence/visual-dev-core/inspector-compact.png) | 316 / 394 px | Selected: readable values with less scrolling. |

Also captured [dark desktop](evidence/visual-dev-core/studio-atlas-dark.png) and [dark narrow](evidence/visual-dev-core/studio-atlas-dark-narrow.png). The source of truth remains the authored project; screenshots are disposable fixture evidence.

## Performance

[Local measurements](evidence/visual-dev-core/performance.json) cover three Chromium trials at 1440 × 900 against the development server. Canvas readiness was 1.29–1.77 s, selection 51–69 ms, multi-selection 66–68 ms, zoom 14–16 ms, text preview 42–66 ms and persistence acknowledgement 113–130 ms. These wall times include browser automation and are not production guarantees. Mapping was measured at 100, 1,000 and 4,000 elements; JSX mapping at 4,000 was 130 ms in this run. Reproduce with `RUNIUM_BENCH_URL` pointing to a disposable local server and `node scripts/visual-dev-benchmark.mjs`. Larger documents and slower devices need further measurement.

## Interaction cost and acceptance

The prior text flow required Apply followed by a confirmation; a deterministic HTML text edit now requires Apply only. Shared JSX and CSS and structural changes still disclose impact and require confirmation. The Studio Atlas browser test covers selecting a heading, editing, saving, reloading and interacting with the preview. The React test covers source editing, interaction and reload. Source tests cover atomic selection, dimensions, SVG, grouping and explicit media rules. Full professional design assignment timing and independent assistive technology testing remain outstanding.

Baseline reconciliation: main advanced to `6ba49f9` (#273) during implementation. Its Visual Dev and account changes were retained when rebasing.

## Final visual review

The independent reviewer compared the rendered variants and selected compact rows. The first dark review identified low contrast in inactive mode labels and small canvas space at 1024 px. The final [dark desktop](evidence/visual-dev-core/studio-atlas-dark.png) and [dark narrow](evidence/visual-dev-core/studio-atlas-dark-narrow.png) captures were reviewed again: labels and resize handles were legible, and collapsing panels raised fit scale from 39% to 70%. A browser regression covers corner resizing and reopening the panels. Static images do not establish keyboard or assistive technology behavior.

Earlier acquisition work is recorded in [the research register](../research/visual-dev-acquisition.md). The current adapter deliberately keeps browser geometry and authored source authoritative.

## Activation policy

The owner requested Visual Dev in the view options. The integrated view remains enabled by default; a deployment can set `VITE_VISUAL_DEV_ENABLED=false` to disable it. Phone layouts retain the existing availability restriction. This does not enable native execution or change its separate security gate.

## Current checkout reconciliation

The current checkout is `62d08f7`. The locally tracked `origin/main`
is `5215dee`. The checkout adds default art for blank project previews and
opens Visual Dev from the views menu. These changes do not establish new
canvas or source editing coverage. Existing core screenshots and test counts
above remain historical evidence. Verify the integrated release in CI before
using them as release acceptance.

## Professional maturation increment

The inspector now exposes flex direction, wrapping, row and column gaps,
grid alignment, individual spacing, and item placement through existing
validated source edits. Canvas zoom supports fitting the current selection.
Failed visual saves restore the previous project only if the optimistic
project is still current, preserving later edits.

Verification included 25 Visual Dev unit tests, 12 browser tests with two
workers, and a separate zoom test. Browser coverage included light and dark
automated accessibility checks and narrow desktop panel behavior. Type
checking and the production build passed. The build reported large chunks.
These checks do not establish competitive Figma parity or exhaustive
coverage of storage failure recovery.

An independent rendered review captured the selected Counter heading in
light and dark at 1440×900 and 1024×768. Both themes were readable without
page overflow. At 1024 pixels, expanding both panels reduced canvas fit to
39%, compared with 71% at 1440 pixels. Narrow toolbar labels are hidden,
leaving room for improvement. Screenshots are in
[the review evidence folder](evidence/visual-dev-maturation/).
