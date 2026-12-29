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
