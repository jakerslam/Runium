# UI interaction siege

## Scope and evidence

Exploration used disposable Chromium browser contexts against main at `720a7f4` and the candidate worktree. No owner browser storage was used. Screenshots in [evidence](evidence/ui-siege/) show the panel catalog after Escape and file selection after closing the editor and reloading.

The campaign included a clean-session library and project-menu exploration, a desktop workbench exploration, and seeded returning-layout sessions. Self-review used a separate baseline reproduction and candidate replay. No independent human or agent review was available.

## Interaction inventory and transition coverage

| Surface / control | Preconditions and action | Expected / observed result | Status |
| --- | --- | --- | --- |
| Library / Projects | Clean browser, open Projects | Library, search, filters and new-project action appear | Visually inspected |
| Project Options | Workspace, open then Escape | Menu closes and workspace remains usable | Exercised in seeds |
| View selector | Select Simple Dev, Advanced Dev or Vibe Code | Selected view is pressed; project remains active | Exercised in seeds |
| Explorer / file row | Advanced Dev, select HTML, CSS or JS | Corresponding editor and nonempty source visible | Exercised in seeds |
| Editor recovery | Close Editor, reload, select script.js | Editor returns to viewport, not activity sidebar | Regression and visual replay |
| Add panel | Open catalog, Escape, reopen | Dialog closes and trigger regains focus | Regression and visual replay |
| Catalog search | Filter, Tab and Shift+Tab | Focus stays in dialog | Regression |
| Preview | Initial compilation | Preparing preview status until compiled document exists | Unit regression |

## Friction register

| ID | Severity | Reproduction and cause | Correction / verification |
| --- | --- | --- | --- |
| UI-01 | P1 | Close Editor in Advanced Dev, reload, select a file. Selection changed without a mounted editor. The navigation path only targeted registered editor instances. | Request a viewport editor when none exists, then deliver the pending file on registration. See editor-before/after screenshots and file-selection regression. |
| UI-02 | P2 | Open Add panel and press Escape. The catalog had no Escape handler and blocked view switching. | Handle Escape, contain Tab focus and return focus to the trigger. See catalog-before/after screenshots and keyboard regressions. |
| UI-03 | P3 | Slow initial preview compilation displayed the literal about:blank sentinel in the iframe. | Render a preparing status until a compiled or native URL is available. Unit regression. |
| UI-04 | P1 | Select an uploaded PNG or PDF. The editor group filtered out binary files, leaving the preview unavailable. | PR [#97](https://github.com/jakerslam/Runium/pull/97) renders the existing asset preview in a tab. Upload, preview, save and reload regression passed locally. |

## Seeded replay

Run `pnpm exec playwright test e2e/ui-siege-stress.spec.ts`. Seeds 81230–81239 each execute 100 state-aware steps. The log records the action and view at each step and captures runtime errors. The initial layout scenarios are default, closed editor after reload, and search panel after reload. Desktop sizes span 1024–2560 pixels. Each test writes an interaction log to its output directory.

The first baseline run failed seeds 81231, 81232, 81234, 81235, 81237 and 81238 at file navigation. Seeds 81231 and 81232 were replayed after the fix, followed by a successful ten-seed run. The [recorded replay](evidence/ui-siege/seed-replay.json) contains 1,000 steps. A step may include opening and dismissing a menu or dialog. The count is not a count of unique controls or defects.

## Findings and limits

- Eight distinct controls were exercised in the seeded action set, counting the three view buttons, three file rows, Project Options and Add panel. Focus and layout setup controls were exercised separately.
- Four defects were identified, with two at P1, one at P2 and one at P3. Corrections are in #94 and #97. No P0 was observed in these sessions.
- The closed-editor case is verified for the tested desktop layouts. The campaign does not establish every asset type, every docking arrangement, or every project migration.
- The seeded fixtures cover layout restoration, with the default scenario starting fresh. They do not represent a 10–30 project library or a physical mobile device.
- Provider credentials, external publication, screen readers, browser zoom, light-theme visual review, and prolonged physical-device sessions still require separate verification. No real credentials or owner data were used.
- Further exploratory work remains on project lifecycle combinations, editor splits and drag operations, preview failure recovery, and mobile layouts. Review screenshots and interact with these surfaces before treating the full campaign as complete.

## Exploratory session log

| Session | Actions and observations |
| --- | --- |
| Desktop discovery | Opened Projects, inspected the library, returned to workspace, opened Project Options and dismissed with Escape. Inspected the desktop editor and preview visually. |
| Editor recovery | Closed Editor, reloaded and clicked script.js. Baseline showed a blank editor region. Candidate displayed the source in the viewport. |
| Keyboard navigation | Opened Add panel and pressed Escape. Baseline retained the overlay. Candidate closed it and restored focus. |
| Returning library | Created and renamed a disposable project, returned to Library, favorited and duplicated a project, moved a disposable project to Trash, restored and reopened it. |
| Mobile emulation | At 390px, checked Simple Dev and Vibe Code, opened Project Options and inspected disconnected AI onboarding. At 320px, returned to Simple Dev and verified the body had no horizontal overflow. |

The mobile and library screenshots are [mobile Vibe](evidence/ui-siege/mobile-vibe.png) and [returning library](evidence/ui-siege/library-returning.png). The [baseline seed log](evidence/ui-siege/seed-81231-before.json) reproduces the closed-editor failure against `720a7f4`.

## Release verification

PR [#94](https://github.com/jakerslam/Runium/pull/94) merged as `29841f1ebe3b7b16ce7eb3c1deabc38b5536d64d` after layout, release, GitGuardian and Vercel preview checks passed. The production build passed locally. All 411 unit tests passed with one worker and a 60-second timeout. The initial parallel run hit timeouts and passed on serial replay.

The Vercel production status for the #94 merge commit reported successful deployment. Seventeen additional browser tests passed across mobile workbench, Vibe controls, library and lifecycle, preview diagnostics, and persisted preview state. After the Home navigation change in #93, the new tests explicitly enter Workspace before selecting a development view.
