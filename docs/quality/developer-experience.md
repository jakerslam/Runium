# Developer experience benchmark

Baseline: commit `2b1846e`, browser evaluation pending. Scores reflect the observed interface and are provisional until sustained dogfood sessions are replayed. Scale: 1 = blocking, 5 = usable with recurring friction, 10 = polished and dependable.

| Category | Simple Dev | Advanced Dev | Evidence / next measurement |
|---|---:|---:|---|
| Editor | 5 | 5 | CodeMirror edits worked in landing, JavaScript, and React tasks; keybinding/latency audit remains. |
| Workspace | 5 | 6 | Advanced file tree and tabs supported adding files and returning after reload; cycle 1 confirmed that closing all tabs now clears the editor instead of showing an unselected file. Full layout/scroll audit remains. |
| Discoverability | 5 | 4 | Templates are in a selector inside Project Options; naming was missing and is fixed in campaign branch. |
| Efficiency | 5 | 5 | Landing: 8 UI actions to create, template, edit, run and save; timed samples need a stable browser benchmark. |
| Continuity | 5 | 5 | React project reloaded with source and preview restored; closing an active tab now transfers focus to the selected neighbor. Cursor/scroll restoration not assessed. |
| Feedback | 5 | 5 | JavaScript runtime error was surfaced, then preview recovered after repair and reopen. |
| Visual quality | 6 | 6 | Dark editor / light preview is coherent; compare narrow and desktop screenshots. |
| Accessibility | 4 | 6 | Keyboard tab navigation now uses Left/Right, Home/End and roving focus; close returns focus predictably. Screen-reader announcements remain unverified. |
| Reliability | 5 | 6 | Full local suite passes (276 unit, 52 browser, 1 credential-gated skip); tab close and key navigation have dedicated UI regressions. |
| Overall experience | 5 | 6 | Modest improvement from clearer editor state and fewer focus recovery steps; file cursor/scroll persistence and deeper preview/performance audits remain. |

## Campaign completion status

The campaign completed four source refinement cycles across the responsive landing project, JavaScript error recovery, React/TypeScript returning-developer workflow, and editor tab/focus behavior. The reusable UI harness now also includes a keyboard-only workflow that creates no pointer interactions after page load. It uses Project Options, switches to Advanced Dev, opens `script.js` with Ctrl/Cmd+P Quick Open, edits, saves with Ctrl/Cmd+S, and runs with Ctrl/Cmd+Enter. The focused replay passed in 3.5s.

The final verification on the audit branch passed **276 unit tests**, **53 browser tests** with **1 credential-gated skip**, and the production build in **38.5s**. Startup samples were 2674ms, 677ms, and 901ms. Existing large production chunks remain visible in the build report. The template selector was not included in the keyboard-only path because simulated keyboard operation did not select an option in the open Project Options popover; its pointer driven template workflows continue to pass. This interaction deserves a dedicated manual keyboard accessibility review before claiming complete keyboard parity.

## Friction register

| ID | Workflow | Reproduction | Expected / actual | Frequency / severity | Evidence | Fix / replay |
|---|---|---|---|---|---|---|
| DX-01 | New Simple Dev project | Open Project Options, create project, select a template | Expect template control to be named and discoverable; earlier rendered selector was unnamed. | Common / medium | Dogfood test selects it by label | Fixed: added `aria-label="Load project template"`; stable semantic locator and replay passed. |
| DX-02 | Advanced Dev editor tabs | Open a second file, then close all open tabs | Expected the editor to reflect that no file is open; actual behavior left the first project file rendered with an empty tab strip. | Common / medium | UI replay `closing the final editor tab`; after screenshot `test-results/dx-empty-editor-after.png` | Fixed: render the existing empty state when `openFileIds` is empty; replay passed with the preview intact. |
| DX-03 | Keyboard file navigation | Focus the active editor tab and press ArrowLeft/ArrowRight, Home, and End | Expected conventional tab navigation; actual behavior left focus/selection unchanged on arrow keys. | Common / medium | UI replay `editor tabs support arrow-key navigation`; failure context recorded in Playwright results | Fixed: roving tab focus and wraparound Left/Right plus Home/End navigation; focused replay passed. |
| DX-04 | Simple Dev save feedback on narrow screens | At 390px, edit the project and press Save | Expected visible save confirmation; save worked but the `Saved` status was hidden below 940px. | Common / medium | Landing site replay; before DOM showed status `hidden`; after screenshot `test-results/dogfood-landing-site-mobile.png` | Fixed: keep the compact status visible in the mobile action row; replay passed. |
| DX-05 | Keyboard-only template loading | Open Project Options, tab to Load project template, and use arrow keys/Enter | Expected selection to load the chosen template. Playwright keyboard replay left the disabled placeholder selected while focus was on the select; the same templates load through the visible pointer workflow. | Occasional / medium | Failed keyboard replay context in ignored `test-results/dogfood-campaign-keyboard-*/error-context.md`; no source edits made to hide the failure | Open: isolate native select behavior in the rendered browser and improve keyboard affordance or control semantics, then replay with no pointer use. |

## Browser evidence, cycle 1 baseline

The reusable `e2e/dogfood-campaign.spec.ts` drove controls and editor fields through Playwright, not app internals. `pnpm exec playwright test e2e/dogfood-campaign.spec.ts --reporter=line` passed **3/3** on this branch (12.2s). It exercised a responsive landing template and comment-only edit, JavaScript runtime error and recovery, and a returning developer reopening a multifile React project. Screenshot checkpoints are in ignored local `test-results/dogfood-*.png` artifacts. Functional assertions passed; the UX score table above remains provisional.

Observed actions: landing path counted 8 clicks/keyboard operations before its checkpoint; selecting a template took two menu interactions plus the selector. Main friction confirmed during the earlier run: the template selector lacked an accessible name, making stable semantic automation impossible. The branch adds `aria-label="Load project template"`; the same UI workflow now passes with `getByLabel`. Before/after rendered text matched around a comment-only edit. Replay is technically verified; visual screenshot comparison and measured editor latency remain open.

## Interaction replay: file continuity and resize

An added UI-only regression test in `e2e/dogfood-campaign.spec.ts` opens the React template in Advanced Dev, types a marker at the end of `App.tsx`, switches to `index.html` and back, then returns to Simple Dev and drags the accessible editor/preview splitter. Initial attempt exposed that the separator exists only in Simple Dev; moving resize verification to Simple Dev fixed the test setup. Final focused replay passed in 5.3s. It verifies source continuity and a changed splitter coordinate. This is a measured workflow improvement in verification quality; no code fix was necessary because both interactions already worked.

## Editor keyboard replay

A new UI regression check exercised the CodeMirror Find shortcut, entered a query, closed Find with Escape, and confirmed focus returned to the editor. The first assertion incorrectly expected a literal `1 of 1` result counter; rendered accessibility evidence showed CodeMirror exposes next/previous/all controls but no such counter. The assertion now checks the actual accessible Find field and query value. Focused replay passed in 3.3s. No product change was indicated by this observation.

## Editor responsiveness sample

A 120-line paste-style insertion through the visible CodeMirror field passed in 3.3s total test time, preserving the final line. An earlier 120-line character-by-character Playwright sequence took 18.6s; because that path sends thousands of automation key events, this is explicitly excluded as a measure of editor latency. These are local browser samples, not device-independent performance claims. There is no confirmed editor responsiveness defect from this evidence.

## Narrow-screen visual inspection

`e2e/mobile-workbench.spec.ts` passed at 390×844 and 1280×900. Added screenshot checkpoints for Advanced Dev at both sizes. Manual inspection of `dx-advanced-mobile-390.png` shows the mobile pane strip is horizontally scrollable; only the first several pane labels fit onscreen, while the active editor remains full width and document scroll does not overflow horizontally. Pane switching was exercised by the test. This is functional but discoverability of offscreen panes remains a watch item, not yet a demonstrated failure.

## Startup/reload performance sample

Added `e2e/dx-performance.spec.ts`, which starts a fresh browser page and waits for the visible `index.html` editor, then repeats two reloads in the same browser context. Local samples were **1638 ms cold**, **940 ms**, and **868 ms**; this is one machine/browser run and is not a cross-device claim. P95 under this three-sample set is 1638 ms. Screenshot: ignored `test-results/dx-startup-ready.png`. No startup optimization was justified by this sample.

## Multifile application dogfood extension

Expanded the returning-developer React workflow into a small course shelf app. The test creates `catalog.ts`, `brand.svg`, and reusable `BookSearch.tsx` through Explorer, edits `App.tsx` through the editor, imports both local files, React, and `date-fns`, renders the asset and catalog, and verifies search filtering in the preview. It then saves/reloads and verifies all source files, asset, package-backed date label, and preview restoration. The latest focused UI replay passed in **6.6s**. The app uses reactive component state; persistence of that query state across reload remains unclaimed because the preview sandbox has an opaque origin and storage behavior was not established.

## Regression and build recheck after Project B expansion

After adding the npm-backed React app and editor checks: `pnpm test` passed **276/276 tests across 63 files**; `pnpm exec playwright test e2e --reporter=line` passed **50**, skipped **1** credential-gated GitHub integration, and failed none; `pnpm build` passed in **52.75s**. Build still reports large compiler/framework chunks (including a 7.36 MB minified application chunk and ~14 MB esbuild WASM), so bundle loading remains a measurable performance concern for a later focused investigation.

## Returning-project maintenance and portability

Extended the Project History acceptance workflow to use the visible Project Options menu to export Source ZIP, then the Import action and native file chooser to reimport the actual downloaded bytes. The first attempts exposed a test-fixture issue: Playwright's temporary download path has no `.zip` extension, so Runium correctly reported “Choose an HTML file or ZIP archive.” Passing the same bytes with `download.suggestedFilename()` through the chooser resolved it. Final replay passed in **8.3s** and verified two project options, restored Counter source in the editor, and the rendered Counter preview. Screenshot: ignored `test-results/dx-maintenance-imported-project.png`. This is the first verified Project C export/reimport loop.

## Refinement cycle: closing the last editor tab

**Dogfood / autopsy:** In Advanced Dev, load the React + TypeScript starter, open `App.tsx` through Explorer, then close `App.tsx` and the original `index.html` tab. Before the fix, the tablist had zero tabs while the editor still rendered `index.html` from the component's fallback-to-first-file logic. This was confirmed through the rendered DOM and a failing UI assertion.

**Polish:** `CodeStudioEditorGroup` now renders its existing “Select a file from Explorer to start editing” message when there are no open tabs. The preview remains mounted and running.

**Replay / fortify:** The same visible-control workflow passed after the change. It used 6 counted interactions; the focused run passed in 1.1 minutes on the local browser (including page startup). The after screenshot is `test-results/dx-empty-editor-after.png`; these Playwright outputs are ignored local evidence.

## Refinement cycle: keep keyboard focus after closing a tab

**Dogfood / autopsy:** Replayed the same two-tab close workflow and checked the focus target after closing `App.tsx`. The neighboring `index.html` tab became selected, but focus fell to the document body. The regression assertion failed against the rendered UI.

**Polish:** Closing an active tab now focuses the newly active tab. Closing the last tab moves focus to the named Open files tablist, which remains a usable focus landmark while the editor shows its empty state.

**Replay / fortify:** The combined close workflow passed with focus assertions for both outcomes. The preview remained visible. Interaction count remains 6, and test annotations record the measured end-to-end latency for each replay.

## Refinement cycle: keyboard navigation between open files

**Dogfood / autopsy:** In the React project, opened `App.tsx` next to `index.html`, focused the active tab, and pressed ArrowLeft. Before the fix, the index tab did not receive focus or become selected. The first UI assertion failed.

**Polish:** Added standard roving focus to the editor tab strip: Left/Right wrap between open files, and Home/End select the first/last tab. The active tab is the sole tab stop.

**Replay / fortify:** Replayed Left, Right, Home, and End using keyboard input. The focused test passed and asserted both focus and `aria-selected` after navigation. This completes three new focused refinement cycles in this campaign branch; the full regression and build recheck remains in the queue.

## Final regression and build gate

After four refinements, `pnpm test` passed **276 tests across 63 files**. `pnpm exec playwright test e2e --reporter=line` passed **52 tests**, skipped **1** credential-gated GitHub integration test, and failed none; the dedicated dogfood suite passed **8/8**. The final `pnpm build` passed in **30.02s**, including TypeScript checking. The production bundle still reports large chunks (up to 7.36 MB JS and 15.84 MB WASM before gzip); bundle optimization was not part of these interaction fixes and remains a measured follow-up candidate.

The reusable Playwright config now supports `RUNIUM_PREVIEW=1` to serve and exercise `dist/` through the same UI tests. The two tab regressions passed against the built production preview (**2/2 in 4.3s**), then the expanded landing-site workflow also passed against production preview (**1/1 in 4.5s**).

## Refinement cycle: keep save confirmation visible on mobile

**Dogfood / autopsy:** Expanded Project A into a responsive Field Notes site with navigation, three story cards, a principles section, and an interactive signup message. At 390×844, the real save action completed but its status node was hidden by the shared `max-width: 940px` rule. The UI regression timed out looking for the “Saved” status and the rendered DOM reported it as hidden.

**Polish:** Keep the small save status visible in the existing narrow-screen action row. The extra label fits alongside Save, Publish, Share, Stop, and Run.

**Replay / fortify:** Repeated the full UI workflow: build the site in Simple Dev, exercise the signup, verify no horizontal overflow at 390px, save, reload, and export. It passed in **5.3s** focused test time. The final mobile screenshot is `test-results/dogfood-landing-site-mobile.png`. Project A now provides evidence for real editing and interaction instead of a comment-only change.
