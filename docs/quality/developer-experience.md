# Developer experience benchmark

Baseline: commit `2b1846e`, browser evaluation pending. Scores reflect the observed interface and are provisional until sustained dogfood sessions are replayed. Scale: 1 = blocking, 5 = usable with recurring friction, 10 = polished and dependable.

| Category | Simple Dev | Advanced Dev | Evidence / next measurement |
|---|---:|---:|---|
| Editor | 5 | 5 | CodeMirror edits worked in landing, JavaScript, and React tasks; keybinding/latency audit remains. |
| Workspace | 5 | 5 | Advanced file tree and tabs supported adding files and returning after reload; full layout/scroll audit remains. |
| Discoverability | 5 | 4 | Templates are in a selector inside Project Options; naming was missing and is fixed in campaign branch. |
| Efficiency | 5 | 5 | Landing: 8 UI actions to create, template, edit, run and save; timed samples need a stable browser benchmark. |
| Continuity | 5 | 5 | React project reloaded with source and preview restored; cursor/scroll restoration not assessed. |
| Feedback | 5 | 5 | JavaScript runtime error was surfaced, then preview recovered after repair and reopen. |
| Visual quality | 6 | 6 | Dark editor / light preview is coherent; compare narrow and desktop screenshots. |
| Accessibility | 4 | 4 | Some controls expose names; verify keyboard-only flow and focus return. |
| Reliability | 5 | 5 | Existing tests cover parts of preview and project operations; test recovery over longer sessions. |
| Overall experience | 5 | 5 | Initial estimate; update after full sessions. |

## Campaign queue

1. Baseline screenshots at 1280×900 and 390×844; timing at desktop only so far.
2. Three realistic projects and three Dogfood → Autopsy → Polish → Replay → Fortify → Ship cycles.
3. Editor/workspace/preview/accessibility audits, then evidence-backed fixes.
4. Full tests, production build, merge, and deployed UI verification.

## Friction register

| ID | Workflow | Reproduction | Expected / actual | Frequency / severity | Evidence | Fix / replay |
|---|---|---|---|---|---|---|
| DX-01 | New Simple Dev project | Open Project Options, create project, select a template | Expect template control to be named and discoverable; earlier rendered selector was unnamed. | Common / medium | Add UI trace in cycle 1 | Pending |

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

Expanded the returning-developer React workflow into a small course shelf app. The test creates `catalog.ts` and `brand.svg` through Explorer, edits `App.tsx` through the editor, imports both local files and React, renders the asset and catalog, and verifies search filtering in the preview. It then saves/reloads and verifies source, asset, and preview restoration. The focused UI replay passed in 7.3s. This strengthens Project B coverage; application state persistence across a reload is still not claimed because the preview sandbox has an opaque origin and storage behavior was not established.

## Regression and build recheck after Project B expansion

After adding the npm-backed React app and editor checks: `pnpm test` passed **276/276 tests across 63 files**; `pnpm exec playwright test e2e --reporter=line` passed **50**, skipped **1** credential-gated GitHub integration, and failed none; `pnpm build` passed in **52.75s**. Build still reports large compiler/framework chunks (including a 7.36 MB minified application chunk and ~14 MB esbuild WASM), so bundle loading remains a measurable performance concern for a later focused investigation.

## Returning-project maintenance and portability

Extended the Project History acceptance workflow to use the visible Project Options menu to export Source ZIP, then the Import action and native file chooser to reimport the actual downloaded bytes. The first attempts exposed a test-fixture issue: Playwright's temporary download path has no `.zip` extension, so Runium correctly reported “Choose an HTML file or ZIP archive.” Passing the same bytes with `download.suggestedFilename()` through the chooser resolved it. Final replay passed in **8.3s** and verified two project options, restored Counter source in the editor, and the rendered Counter preview. Screenshot: ignored `test-results/dx-maintenance-imported-project.png`. This is the first verified Project C export/reimport loop.
