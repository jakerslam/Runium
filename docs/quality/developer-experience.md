# Developer experience benchmark

The latest campaign review is in [campaign-quality-assessment.md](campaign-quality-assessment.md). Earlier observations below describe their original checkpoints.

Campaign evidence is collected in the current isolated branch from actual rendered Runium controls and editor fields. Scores are independent judgments against observed friction (1 = blocking, 5 = usable with recurring friction, 10 = polished and dependable). They are provisional where the checklist below identifies an unverified surface.

| Category | Simple Dev | Advanced Dev | Evidence behind current score |
|---|---:|---:|---|
| Editor | 6 | 6 | Multiline landing edits, React/TypeScript edits, CodeMirror bracket pairing, undo/redo, multi-cursor, folding, Find, and completion all replay. 2,000-line paste is measurable but slow as automation input; full editor latency and large-file scrolling are not isolated. |
| Workspace | 6 | 7 | File switching, tab close/focus, arrow navigation, resize, view changes, layout presets, and workspace restore are covered. Narrow pane destinations remain partially off-screen. |
| Discoverability | 6 | 6 | Named template control and keyboard handoff work. Advanced controls remain dense and the narrow pane strip gives a weak cue that more views are off-screen. |
| Efficiency | 6 | 6 | Four edit/run/preview cycles measured; template selection, Quick Open, save/run shortcuts, and file navigation have UI replays. No competitor timing benchmark was captured. |
| Continuity | 8 | 8 | Source, active project, preview, project snapshots, compare/restore, ZIP export/reimport, and project-scoped preview storage have UI coverage. Cursor/scroll restoration across all project-switch cases is not fully measured. |
| Feedback | 7 | 7 | Save status, runtime error/recovery, diagnostics, completion and preview feedback are visible in replays. Preview storage quota errors surface in the console. |
| Visual quality | 7 | 7 | Desktop and 390px screenshots were inspected. The app preview is responsive and readable; Advanced Dev mobile navigation is crowded. |
| Accessibility | 6 | 7 | Keyboard-only project, template, file, edit, save and run workflow; focus restoration; semantic labels; and automated WCAG 2 A/AA checks on both primary views pass. No screen reader session or full assistive-technology audit was performed. |
| Reliability | 7 | 7 | Current local unit suite passed 279 tests; browser acceptance passed 61 with 1 credential-gated GitHub skip; production build and focused production-preview checks passed. The 7.37 MB JS chunk remains a startup concern. |
| Overall experience | 7 | 7 | Core development workflows are coherent and recoverable, with proven keyboard, tab, mobile feedback, and preview-state improvements. Narrow navigation, bundle weight, and broad competitor timing still constrain the score. |

## Current campaign status

Three end-to-end refinement cycles are covered by the reusable Playwright harness: Simple Dev landing-site creation and mobile save feedback; JavaScript runtime error recovery and editor continuity; React + TypeScript multifile work and returning-developer file/tab behavior. Additional fixes cover final-tab empty state, tab focus transfer, arrow-key tab navigation, and template-picker focus return. The landing template is asserted multiline in the editor, then replaced with a custom responsive Field Notes site and inline SVG mark; the site preview is checked at desktop and 390px widths, its signup interaction is exercised, and save/reload/export are replayed.

Latest verification: `pnpm exec playwright test e2e --reporter=line` passed 56 tests with 1 credential-gated GitHub test skipped. `pnpm exec vitest run --maxWorkers=1` passed 276 tests across 63 files; the default parallel run exceeded 5-second limits in compiler/Git tests under load. `pnpm build` passed in 23.74s. Preview edit-to-visible samples were 254, 522, 148, and 143 ms; visible file switch was 270 ms. A 2,000-line `fill` took 11,915 ms including app update work, and Chromium reported the same 91.7 MB heap before and after. Startup-to-editor samples were 997, 513, and 1,179 ms. These are single-machine samples, not cross-device claims.

A keyboard-only CodeMirror replay covers bracket pairing, undo/redo, multiple cursors, and folding. A separate TypeScript template replay opens completion with Ctrl+Space and measures the response; this is the supported shortcut (Cmd+Space is intercepted by the host OS on this machine). A keyboard-only workflow also covers template selection, Quick Open, editing, save and run. The new axe Playwright check covers primary Simple and Advanced Dev surfaces against WCAG 2 A/AA. Automated tests do not substitute for screen-reader evaluation.

The production build still emits a 7.36 MB JavaScript chunk (2.12 MB gzip) and a 3.19 MB Sass chunk (685 KB gzip), with a warning over 500 KB. The campaign has measured this risk but has not performed a safe, evidence-backed bundle split. Project B has reactive search/filter state, custom SVG, local modules, and `date-fns`; the React search query now survives preview rerun and Runium reload through project-scoped `localStorage`, with a separate counter workflow covering the same storage bridge. Project C verifies project history, diff, recovery snapshot, restore, and workspace backup/restore through the rendered controls. The source ZIP path from Project Options uses the Simple Dev import pipeline and is not the appropriate round-trip for the Advanced project in this test. A real GitHub integration test remains credential-gated and skipped.

PR #4 was merged as `8b5b1b593a16778a79ae8e4986a70771b7b9ae59`. After the main-branch workflow passed unit tests, browser acceptance, production archive construction, and release publication, the live Runium interface at `https://runium.vercel.app/` reported that exact commit and rendered the preserved Counter project. The named “Load project template” control was present in Project Options; it was opened and closed without changing the live project.

## Screenshot evidence

Screenshots are committed under `docs/quality/evidence/`. They show the formatted starter, finished landing page at desktop and mobile sizes, Advanced Dev desktop and mobile layouts, TypeScript completion, persistent preview state, and Runium source editing. Direct visual inspection across the 1440px and 390px captures found that the Simple Dev actions stay available while the product preview reflows, and that Advanced Dev keeps the active editor full width while its pane strip clips horizontally on narrow screens. The desktop workbench gives Explorer, Editor, and Preview simultaneous space; the narrow view deliberately switches panes. The current minimalist dark chrome with a light app preview remains coherent. No additional decorative redesign was selected; the narrow pane strip remains a recorded discoverability issue. These are inspected responsive comparisons, not a controlled pixel-diff tournament, and no before/after screenshot pair exists for every refinement.

## Friction register

| ID | Workflow | Reproduction | Expected / actual | Frequency / severity | Evidence | Fix / replay |
|---|---|---|---|---|---|---|
| DX-01 | New Simple Dev project | Open Project Options, create project, select a template | Expect template control to be named and discoverable; earlier rendered selector was unnamed. | Common / medium | Dogfood test selects it by label | Fixed: added `aria-label="Load project template"`; stable semantic locator and replay passed. |
| DX-02 | Advanced Dev editor tabs | Open a second file, then close all open tabs | Expected the editor to reflect that no file is open; actual behavior left the first project file rendered with an empty tab strip. | Common / medium | UI replay `closing the final editor tab`; after screenshot `test-results/dx-empty-editor-after.png` | Fixed: render the existing empty state when `openFileIds` is empty; replay passed with the preview intact. |
| DX-03 | Keyboard file navigation | Focus the active editor tab and press ArrowLeft/ArrowRight, Home, and End | Expected conventional tab navigation; actual behavior left focus/selection unchanged on arrow keys. | Common / medium | UI replay `editor tabs support arrow-key navigation`; failure context recorded in Playwright results | Fixed: roving tab focus and wraparound Left/Right plus Home/End navigation; focused replay passed. |
| DX-04 | Simple Dev save feedback on narrow screens | At 390px, edit the project and press Save | Expected visible save confirmation; save worked but the `Saved` status was hidden below 940px. | Common / medium | Landing site replay; before DOM showed status `hidden`; after screenshot `test-results/dogfood-landing-site-mobile.png` | Fixed: keep the compact status visible in the mobile action row; replay passed. |
| DX-05 | Keyboard template selection handoff | Open Project Options, tab to Load project template, type `r` | The responsive template loaded, but closing the popover dropped focus to the document body and interrupted keyboard progress. | Occasional / medium | Keyboard-only Replay assertion reproduced the focus loss after the rendered template changed | Fixed: after template load, return focus to the Project Options trigger; replay asserts focus then continues to Advanced Dev. |
| DX-06 | App state in embedded preview | Create a Simple Dev app that reads and writes `localStorage`, increment its counter, rerun, then reload Runium | Expected app state to survive a preview restart; actual iframe storage access threw `SecurityError` because the preview has an opaque origin. | Common for apps using browser storage / medium | Initial UI reproduction; persistent counter replay and screenshot | Fixed: project-scoped synchronous storage shim over the existing message bridge; iframe isolation remains, and rerun plus full application reload preserve the counter. Quota errors are surfaced. |
| DX-07 | Advanced Dev file navigation and editor tabs | Open `styles.css`, then `App.tsx`; edit App and refresh | Expected the active editor to remain on App with both tabs reachable; actual Explorer navigation was replayed after the project file list changed, switching the active editor back to CSS. Explorer's split extension control also dropped the complete filename from the accessible name. | Frequent / high | UI-only React + TypeScript replay; before-fix refresh assertion failed; before/after screenshots `test-results/editor-tabs-before.png`, `editor-tabs-three-files.png`, and `editor-tabs-restored-after-refresh.png` | Fixed: consume each navigation sequence once; preserve tab order and active file per project/editor group; keep full file names accessible; add per-tab close, keyboard and drag reorder, and explicit split-right/down actions. Focused replay passed 5/5. |

## Browser evidence, cycle 1 baseline

The reusable `e2e/dogfood-campaign.spec.ts` drove controls and editor fields through Playwright, not app internals. `pnpm exec playwright test e2e/dogfood-campaign.spec.ts --reporter=line` passed **3/3** on this branch (12.2s). It exercised a responsive landing template and comment-only edit, JavaScript runtime error and recovery, and a returning developer reopening a multifile React project. Screenshot checkpoints are in ignored local `test-results/dogfood-*.png` artifacts. Functional assertions passed; the UX score table above remains provisional.

Observed actions: landing path counted 8 clicks/keyboard operations before its checkpoint; selecting a template took two menu interactions plus the selector. Main friction confirmed during the earlier run: the template selector lacked an accessible name, making stable semantic automation impossible. The branch adds `aria-label="Load project template"`; the same UI workflow now passes with `getByLabel`. Before/after rendered text matched around a comment-only edit. Replay is technically verified; visual screenshot comparison and measured editor latency remain open.

## Interaction replay: file continuity and resize

An added UI-only regression test in `e2e/dogfood-campaign.spec.ts` opens the React template in Advanced Dev, types a marker at the end of `App.tsx`, switches to `index.html` and back, then returns to Simple Dev and drags the accessible editor/preview splitter. Initial attempt exposed that the separator exists only in Simple Dev; moving resize verification to Simple Dev fixed the test setup. Final focused replay passed in 5.3s. It verifies source continuity and a changed splitter coordinate. This is a measured workflow improvement in verification quality; no code fix was necessary because both interactions already worked.

## Editor keyboard replay

A new UI regression check exercised the CodeMirror Find shortcut, entered a query, closed Find with Escape, and confirmed focus returned to the editor. The first assertion incorrectly expected a literal `1 of 1` result counter; rendered accessibility evidence showed CodeMirror exposes next/previous/all controls but no such counter. The assertion now checks the actual accessible Find field and query value. Focused replay passed in 3.3s. No product change was indicated by this observation.

## Editor responsiveness sample

A 120-line paste-style insertion through the visible CodeMirror field passed in 3.3s total test time, preserving the final line. An earlier 120-line character-by-character Playwright sequence took 18.6s; because that path sends thousands of automation key events, this is explicitly excluded as a measure of editor latency. These are local browser samples, not device-independent performance claims. There is no confirmed editor responsiveness defect from this evidence.

## Advanced Dev tabs and explicit editor splitting — 2026-12-22

**Dogfood / autopsy:** Using the React + TypeScript starter, open `styles.css`, open `App.tsx`, edit App, then refresh. A one-file-at-a-time tab test passed, but the multi-file persistence replay selected CSS again after editing App. The cause was a navigation request that remained in React state after its first use: when edited source changed the available-file set, the navigation effect ran again and applied the old request. The existing Explorer stem/extension control also made the full file path unavailable as the source button's accessible name.

**Polish:** Editor groups now consume each navigation sequence once, persist ordered tabs and active selection by project and Dockview group, and validate restored IDs against current text files. Tabs show consistent file icons and individual close controls. Dragging or `Alt+Shift+Left/Right` reorders tabs; ArrowLeft/Right and Home/End still navigate. The active tab scrolls into view. Compact split-right and split-down actions add native Dockview editor groups; ordinary file opens continue to target the active group. Explorer's visible inline extension action remains, with the complete filename restored as the open button's accessible name.

**Replay / fortify:** The UI-only acceptance flow created the React project through Runium, opened three files, reopened an existing file without duplication, reordered tabs, edited App, saved, refreshed, and closed inactive CSS while confirming App stayed selected. A second rendered-UI flow clicked Split editor right, opened App into the new group, and checked both groups' visible contents and bounding boxes for overlap. The combined focused replay passed **5/5** tests in **16.7s**; the main multifile scenario counted **12** UI interactions after project setup. A separate required web-project replay then used the Responsive landing page, created **12** files through Explorer across nested directories (including duplicate basenames and a long name), edited and switched `index.html`, split the editor, opened Terminal, saved, and refreshed. It passed in **8.7s** with **49** counted UI actions and confirmed both groups and source state after reload. Screenshots: `test-results/editor-tabs-before.png`, `editor-tabs-three-files.png`, `editor-tabs-restored-after-refresh.png`, `editor-split-independent-groups.png`, `editor-tabs-ten-file-project.png`, `editor-tabs-ten-file-terminal.png`, and `editor-tabs-ten-file-restored.png` (ignored local Playwright evidence).

| Experience dimension | Score / 10 | Evidence |
|---|---:|---|
| Discoverability | 7 | Visible per-tab close and split-right/down controls; no separate editor-window menu is needed to split. |
| Responsiveness | 7 | Tab activation replaces the current group's editor and the active tab scrolls into view; full large-project latency was not measured in this replay. |
| Efficiency | 8 | Three files, duplicate open, edit, save, refresh, reorder and inactive close completed in 12 counted actions after setup. |
| Visual clarity | 8 | One compact file-tab strip per editor group; the split replay showed two adjacent, non-overlapping groups. |
| Interaction consistency | 8 | Explorer opens into the active group; Dockview handles explicit splits; tab close does not affect source files. |
| Error recovery | 8 | Ordered tab state restores after refresh and invalid/deleted file IDs are filtered from the group state. |
| Overall usability | 8 | Files remain reachable through tab switching, and split groups are explicit. Pointer tab reordering and full context-menu actions still need separate replay. |

The tab context menu now supports closing other tabs, closing tabs to the right, closing all tabs, reopening a closed tab, and moving a tab to another editor group. The focused browser replay also dragged tabs to reorder them and verified the resulting order. Reopen history lasts for the current mounted group. Use Ctrl/Cmd+Shift+T while the group has focus to reopen a closed tab.

Screenshots from the isolated release checkout are in [three files](evidence/editor-tabs-three-files.png), [split groups](evidence/editor-split-independent-groups.png), [nested files](evidence/editor-tabs-ten-file-project.png), [restored groups](evidence/editor-tabs-ten-file-restored.png), and [tab actions](evidence/editor-tab-context-actions.png). The initial screenshot shows the starting state of the updated interface. The original failure was captured in the Playwright error context during the first replay.

The public Vercel app reported commit `99dcbdea4c6970a9ccd4d9e212f89195db6775db` during the production baseline. Opening index.html, styles.css and script.js in a fresh browser showed three file controls and one visible editor surface. The reported overlapping windows did not reproduce in that session. [Production baseline](evidence/editor-tabs-production-baseline.png) and [opened files](evidence/editor-tabs-production-open-files.png) show the observed layout.

Remaining limitations include persistent closed-tab history and complete lifecycle replay for terminal and Vibe Code changes across split groups. The focused replay covers keyboard and pointer reordering, context actions, explicit splitting, and refresh. No claim of complete VS Code/Replit parity is made.

## Narrow-screen visual inspection

`e2e/mobile-workbench.spec.ts` passed at 390×844 and 1280×900. Added screenshot checkpoints for Advanced Dev at both sizes. Manual inspection of `dx-advanced-mobile-390.png` shows the mobile pane strip is horizontally scrollable; only the first several pane labels fit onscreen, while the active editor remains full width and document scroll does not overflow horizontally. Pane switching was exercised by the test. This is functional but discoverability of offscreen panes remains a watch item, not yet a demonstrated failure.

## Startup/reload performance sample

Added `e2e/dx-performance.spec.ts`, which starts a fresh browser page and waits for the visible `index.html` editor, then repeats two reloads in the same browser context. Local samples were **1638 ms cold**, **940 ms**, and **868 ms**; this is one machine/browser run and is not a cross-device claim. P95 under this three-sample set is 1638 ms. Screenshot: ignored `test-results/dx-startup-ready.png`. No startup optimization was justified by this sample.

## Multifile application dogfood extension

Expanded the returning-developer React workflow into a small course shelf app. The test creates `catalog.ts`, `brand.svg`, and reusable `BookSearch.tsx` through Explorer, edits `App.tsx` through the editor, imports both local files, React, and `date-fns`, renders the asset and catalog, and verifies search filtering in the preview. The React component stores the query through the isolated preview storage bridge; UI replay verifies it after Run and Runium reload, then saves/reloads and checks source, asset, dependency-backed date, and filtered preview restoration. The latest focused UI replay passed in **6.2s**. Screenshot: [React query after reload](evidence/react-persistent-query.png).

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

The post-merge CI replay exposed timing between the preview heading appearing and its signup handler attaching, followed by an immediate viewport-width assertion racing the iframe resize. The harness now waits for a user-visible handler-ready marker and polls the rendered iframe width until the 390px layout settles. The landing workflow passed three consecutive focused replays after this adjustment; no delay or product-side special case was added.

## Refinement cycle: status-bar contrast

**Dogfood / autopsy:** Added an automated WCAG 2 A/AA axe scan for the rendered Simple and Advanced Dev primary views. Simple Dev passed. Advanced Dev exposed two status-bar labels at 11px with 3.88:1 contrast against `#141414`, below the 4.5:1 normal-text threshold. The failing nodes were the local-project label and editor position/language readout; axe captured the failing surface in `test-results/a11y-advanced-primary.png`.

**Polish:** Raised the shared status-bar foreground from `#737373` to `#8a8a8a`. This keeps the existing compact status strip and improves legibility without adding UI.

**Replay / fortify:** The same axe scan now passes for Simple and Advanced Dev, with screenshots captured at each checkpoint. The test is committed as `e2e/accessibility-audit.spec.ts`. Manual screen-reader, touch, and full dialog/menu accessibility evaluation remain open and are not represented as complete by this automated result.

## Returning developer maintenance replay

The UI-only maintenance workflow now creates an isolated project, adds `date-fns` in package settings, restructures source into `src/catalog.ts` and `src/components/BookSearch.tsx`, follows a deliberate broken import through Problems and fixes it, checks search filtering and the preview, compares snapshots, then backs up and restores the workspace through Project Options. The restored copy is reopened in Advanced Dev and its source plus preview are checked. The focused replay passes in **8.2s**. This exercises the full backup format because the Project Options “Import” action is a Simple Dev source importer and does not round-trip this Advanced TSX file set.

## Latest automated checks for completion work

`corepack pnpm@10.0.0 exec vitest run --maxWorkers=1` passed **276 tests across 63 files**. `corepack pnpm@10.0.0 exec playwright test --reporter=line` passed **58** and skipped the one credential-gated GitHub integration test. The maintenance replay and axe checks also passed against the local production preview (**2/2**). `corepack pnpm@10.0.0 build` passed in **23.42s**. The latest measured samples were 369/154/416/186 ms for edit-to-visible preview updates, 324 ms for file switching, 8,869 ms for a 2,000-line automated input/update, 94.9/1168/669 ms for workspace readiness, and 97.4 MB heap before and after the large-file workflow. These are local observations, not device-independent service targets.

## Remaining evidence boundaries

- No manual screen-reader session was available; automated axe coverage is limited to the two primary views.
- The real GitHub push test remains skipped without credentials. Local Git interactions and archive import have separate browser coverage, but no authenticated remote operation is claimed.
- The PR Vercel preview is protected by Vercel SSO, so unauthenticated Playwright cannot inspect that preview URL. After merge, the public production URL was exercised with the same UI-only maintenance replay and accessibility audit; both passed (**2/2**) against `https://runium.vercel.app/`. The first main-branch release run exposed a landing-test timing race; the readiness and viewport-settle regression is now fixed and is being revalidated.
- Project B's React search query and the separate Simple Dev counter use the project-scoped preview storage shim and survive preview and Runium reloads. Storage quota recovery, cross-device sync, and every Storage API edge case remain untested.
- The bundle warning remains: 7.36 MB minified JS and 3.19 MB Sass before gzip. There is no measured, safe split ready to ship.
- Screenshots cover representative desktop and narrow-screen states, but there is no controlled pixel-diff tournament with alternative layout variants or direct VS Code/Cursor/StackBlitz timing comparisons.
- The editor and workspace audit is broad but not exhaustive for every restoration case, screen-reader announcement, resize keyboard gesture, large-file scroll path, or cross-project cursor/scroll combination.
- The full Runium-in-Runium attempt is now exercised and documented below; it proves source import/edit/save, while full-project preview execution remains blocked by the 2 MiB source cap and unresolved module diagnostics.

These limitations stay visible in the benchmark and register; the passing checks above are not used as a proxy for the unevaluated surfaces.

## Stretch attempt: Runium in Runium

The reusable Playwright workflow creates a disposable project, imports an archive produced from the repository commit through Advanced Dev’s **Import ZIP** control, expands the visible file tree, opens `src/components/Utilities/codePlayground.css`, uses CodeMirror Find to change the status-bar color, and saves through the toolbar. The rendered tree exposes more than 200 entries, and the source edit is visible in [the captured checkpoint](evidence/runium-in-runium-source-edit.png). Focused UI replay passed in **7.7s**.

The same workflow presses **Run**. Runium reports unresolved project imports in the imported monorepo and `This preview exceeds the 2 MiB source limit.` The preview remains stopped. Source browsing, editing, and saving work; the entire Runium monorepo cannot run in the embedded preview at its current size and dependency shape. Running `pnpm install`, unit tests, browser tests, and the production build still requires the external Node/pnpm environment. No remote runtime or arbitrary process execution was added.

## Refinement cycle: persistent app state in the sandboxed preview

**Dogfood / autopsy:** Created a disposable Simple Dev project through the visible controls. Its counter app read and wrote `localStorage`; the first rendered run exposed the iframe `SecurityError` because the preview intentionally has an opaque origin without `allow-same-origin`.

**Polish:** Added a project-scoped, synchronous `localStorage` compatible shim inside the preview. It keeps state in the isolated frame and sends string snapshots through the existing source- and token-checked message bridge to Runium's local storage. The iframe sandbox flags remain unchanged. Each project has a 512 KiB quota; quota failures surface in the console.

**Replay / fortify:** Repeated the exact UI flow: create app, increment, wait for storage persistence, click Run, then reload Runium. The count remains at one after both preview and application reload. The focused persistence test and three helper tests pass. Checkpoint: [persistent preview state](evidence/persistent-preview-state.png).

The campaign now has explicit replay coverage for durable app state in Project B. Its local storage is project scoped and local to the Runium browser profile; it is not synced to a remote account.

Final local regression after this refinement: `pnpm test` passed **279 tests across 64 files**; `pnpm exec playwright test --reporter=line` passed **60**, skipped **1** credential-gated GitHub test, and failed none. `pnpm build` passed in **22.63s**. The production preview passed persistent state, Runium-in-Runium import/edit/save, and the Simple/Advanced axe audit (**3/3**). The full imported Runium source still cannot run inside the current preview size and dependency limits, as recorded above.

PR [#8](https://github.com/jakerslam/Runium/pull/8) merged as `553bddf250521742c2fd9d1814670e61a0c6c015`. Its main-branch release and Pages jobs both passed, producing Runium `0.1.0-build.117`. The public Vercel interface then passed the same persistence, Runium-in-Runium source-edit, and axe workflows (**3/3**).

## Competitive campaign checkpoint — 2026-12-21

The persistent competitor register and ten-item opportunity queue live in [competitor-pain-points.md](../research/competitor-pain-points.md); implementation and evidence status live in [competitive-advantages.md](competitive-advantages.md). This checkpoint extends the existing dogfood and benchmark record above. It adds local ownership/recovery and starter-diagnostics observations without treating public complaint counts as prevalence.

### Measured workflow change

| Measure | Before | After | Evidence and scope |
|---|---:|---:|---|
| Workspace-backup actions, starting in Project Library | 3 clicks | 1 click | Open project → Project Options → Back up workspace became one Back up workspace action in the library. |
| Per-project ZIP export from Project Library | Not available | 1 click | Export ZIP is now present on each live project row. |
| Default JavaScript starter diagnostics | 6 problems | 0 problems | Direct rendered-app dogfood found nullable-element and text-assignment diagnostics; default-starter E2E asserts “No problems found” in Advanced Dev after the fix. |
| Simple Dev → Advanced Dev → Simple Dev continuity | JavaScript source and preview count 2 retained | JavaScript source and preview count 2 retained | Local rendered-app observation; existing browser state-continuity coverage remains in place. No switch-latency sample was captured. |
| JSFiddle preview-only counter | 5 interactions | — | Signed-out, 1280×680 direct observation: edit HTML/JS/CSS, Run, click counter; reached 0→1. Sponsored overlay covered part of result. No saved project or timed comparison. |

Project Library now displays the browser-provided storage estimate and persistence status, offers a persistence request, downloads a full workspace JSON backup, imports backups as new copies, and exports a project's files as ZIP. Browser tests mock the Storage API for a deterministic estimate and permission result; the displayed values on real installations remain browser-specific and approximate.

### Competitive dogfood boundaries

Direct hands-on access in this cycle was limited to JSFiddle's signed-out preview workflow and Runium's local rendered app. The remaining product findings are attributed to linked vendor docs, release notes, issue trackers, public reviews, and community reports in the register. No AI provider account or disposable GitHub repository was used, so agent billing, private project recovery, authenticated import, remote push, and publish/deployment comparisons remain unverified. No capability is labeled “demonstrably superior.”

### Final local validation

`corepack pnpm test` passed **279 tests across 64 files**. `corepack pnpm exec playwright test --reporter=line` passed **61 tests**, skipped **1** credential-gated GitHub integration test, and had no failures. Focused tests against the built production preview passed **3/3**, covering the accessibility audit, clean starter diagnostics, and Project Library storage/backup/export recovery. `corepack pnpm build` passed in **25.71s**, including TypeScript checking.

The full browser-run performance sample (single local Chromium run with five workers) recorded preview edit-to-visible samples of **359, 152, 228, and 178 ms**, a visible file switch of **490 ms**, a 2,000-line input/update of **9,449 ms**, and **91.7 MB** heap before and after. Workspace readiness samples were **1,177, 1,170, and 799 ms** (median 1,170 ms; maximum 1,177 ms). Large-input timing includes app update work, and these single-machine results are not device-independent targets or competitor comparisons.

The production bundle still warns about a **7.37 MB** JavaScript chunk (**2.12 MB gzip**) and large WASM assets. Build output also reports browser externalization for `vm`/`fs` and mixed static/dynamic imports. The campaign does not claim these warnings were resolved.

## Final parity-closure verification — 2026-12-21

`corepack pnpm@10.0.0 exec vitest run --maxWorkers=1` passed **290 tests across 66 files**. The full final-branch development-browser suite passed **67**, skipped **1** credential-gated GitHub test, and had no failures; the focused Tailwind suite passed **5/5**. An earlier production-preview UI replay passed **9/9**, followed by a **2/2** production benchmark replay. After the branch fast-forward and rebuild, the production-browser rerun could not start Chromium (`spawn ... EAGAIN`, host process limit); the final build passed and the preview returned HTTP 200. `corepack pnpm@10.0.0 build` passed in **23.69s**, including TypeScript checking.

### Browser measurements

| Measure | Local production-preview sample | Conditions |
|---|---:|---|
| Startup JavaScript | 2,334,603 encoded bytes across 7 assets; 2,336,703 bytes including transfer overhead; 8,114,275 decoded bytes | Earlier local production-preview build, one run; post-fast-forward browser rerun was blocked by Chromium spawn limits |
| Edit-to-visible preview | 138, 65, 67, 67 ms | Four visible edit/run/preview cycles |
| File switch | 366 ms | One Explorer-to-editor switch |
| Large source input | 5,087 ms | 2,000-line automated CodeMirror input/update |
| JS heap | 39.6 MB before and after large input | Chromium `performance.memory`; excludes WASM memory |
| Workspace readiness | 959, 849, 887 ms | Three reload-to-editor samples; median 887 ms, maximum 959 ms |
| Tailwind build | 44.9 ms first compile; 2.7 ms changed-source compile; 5,565 bytes CSS | Final-branch local Chromium development run, not the production-preview bundle test |

The chunk autopsy reduced the largest minified JavaScript file from **7.39 MB (2.13 MB gzip)** to **3.74 MB (1.08 MB gzip)**. Production output now has a **466.65 KB** TypeScript chunk (127.41 KB gzip), a **352.23 KB** Tailwind browser chunk (89.00 KB gzip), and a **1.73 MB** Tailwind WASM scanner (547.75 KB gzip). The former compiler AST work is served by the existing worker, and CSS parsing is deferred. The measured startup resources still include the **3.58 MB** TypeScript worker (about **1.03 MB** encoded); this is part of the captured 2.33 MB startup transfer.

Large deferred outputs remain: Sass **3.19 MB** (685 KB gzip), esbuild WASM **13.98 MB** (3.79 MB gzip), and lightningcss WASM **15.84 MB** (3.78 MB gzip). Vite still reports chunks above 500 KB and browser externalization for `vm`/`fs`. No direct competitor timing, cross-device performance guarantee, full screen-reader session, authenticated GitHub Pages publication, or hosted collaboration parity is claimed. The campaign result is functional parity for the documented local browser workflows, with those boundaries explicit.

## Product identity pass — 2026-12-21

This follow-up evaluates each development view against its own product category. It adds a compact category identity row, distinct restrained active accents, and direct Advanced Dev Quick Open and Command Palette actions. The shared project header stays in place. Before/after captures, the control-placement assessment, and rendered screenshots at desktop and narrow widths are in [`product-identities.md`](../design/product-identities.md).

The product-identity browser regression passes in 4.2 seconds. It checks all three view identities, project ID continuity, the shared preview, Quick Open and Command Palette activation plus Escape focus restoration, 390px layout width, and a source edit carried from Simple Dev through Advanced Dev and Vibe Code Source/Preview. Captures include a before pass (`simple-baseline-1440.png`, `advanced-baseline-1440.png`, `vibe-after-1440.png`) and the current Simple, Advanced and Vibe layouts at desktop and 390px.

| Campaign target | Evidence-based score | Reason and remaining boundary |
|---|---:|---|
| Simple Dev — CodePen workflow quality | 8/10 | Immediate HTML/CSS/JavaScript editing and live preview; touch resizing and competitor task-time comparison were not measured |
| Advanced Dev — VS Code interaction quality | 8/10 | Shared sidebar, project tools, editor groups, terminal, diagnostics and two discoverable navigation actions; nested docking and exhaustive popup-state coverage remain open |
| Vibe Code — conversational workflow quality | 8/10 | Conversation, context, preview and reviewed changes have separate surfaces; deterministic streaming was tested, live provider generation was unavailable |
| View identity and differentiation | 9/10 | Each view names its intended workflow and applies restrained category color; cross-view identity and source continuity passed in the browser |
| Shared design consistency | 8/10 | Common project chrome, typography, semantics and focus treatment remain; view arrangements intentionally differ |
| Cross-view continuity | 9/10 | One source edit and its rendered preview were seen across all three views without a project switch |
| Control placement | 8/10 | High-frequency controls stay in the active workflow; exhaustive menu, hover, loading and touch-state coverage is still incomplete |
| Visual professionalism | 8/10 | Screenshots show distinct, orderly desktop and 390px experiences without page overflow; no complete assistive-technology or device matrix is claimed |

These ratings represent the tested local rendered experience, not controlled user research or feature parity with the referenced commercial products. The full interaction-state limits remain recorded in [`interaction-audit.md`](interaction-audit.md).

### Final validation after identity and mobile refinements

- `npm run typecheck`: passed.
- `npm run test -- --maxWorkers=1`: **307/307 passed** across 70 files.
- `npm run build`: passed in **34.19s**. Existing browser-externalization, mixed static/dynamic import, and large-chunk warnings remain.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:5182 npm run test:browser -- --workers=1 --reporter=line`: **82 passed, 1 skipped**, no failures. The skipped real GitHub test requires a disposable remote credential.
- The primary-control audit reports **26/55/26** visible named buttons in Simple/Advanced/Vibe at 1440px and **25/37/23** at 390px. The Advanced mobile Quick Open and Command Palette actions retain explicit accessible names when their visible text is hidden.

## Integrated final-closure candidate — 2026-12-21

This addendum supersedes earlier browser and control counts in this historical log. The final development run passed **92/93** E2E tests; the only skip is the credential-gated GitHub integration test. Unit tests passed **312/312** across **72 files**, and `tsc --noEmit` passed. The build passed in **28.34s**, transformed **4,182 modules**, and retained the previously known browser `vm`/`fs` externalization, mixed static/dynamic import, and large-chunk warnings.

The final development browser sample measured a 2,000-line / 47,779-character clipboard paste at **32ms to visible text**, **21.5ms paste-handler time**, and **26.4ms to the next paint**. Chromium reported **97.4MB** JS heap before and after; this excludes WASM memory. Preview updates were 153, 122, 112 and 111ms; one file switch was 256ms; workspace readiness after reload was 865, 373 and 898ms. These are local diagnostic samples, not controlled competitor comparisons.

Stress evidence: **50** view switches at **39ms p50 / 66ms p95**; **30** resizes; **30** project-menu open/dismiss cycles; **20** maximize/restore cycles; **20** docking rearrangements at **215ms p50 / 224ms p95**; and **20** nested splits at **98ms p50 / 113ms p95**. The docking and split flows emitted zero browser page errors.

The final integrated addendum below records the supported browser suite against the built local production preview. Static chunks still include large, deferred compiler and WASM assets: the initial app chunk is 719KB, `CodeStudioWorkspace` 729KB, Sass 3.19MB, Ruff WASM 11.03MB, esbuild WASM 13.98MB, and lightningcss WASM 15.84MB before gzip. The warnings and sizes are not represented as resolved.

### Built local production-preview sample

The first supported browser pass against the final local `dist` measured **13 JavaScript assets**, **1,925,773 encoded bytes**, **6,772,348 decoded bytes**, and **1,929,673 transferred bytes** at startup. Workspace-to-preview was **952ms**; four preview cycles measured **154, 91, 74, 68ms**; file switching was **366ms**. The 2,000-line paste was visible in **37ms**, with **23.1ms** in the paste handler and **29.5ms** to next paint. Chromium reported **47.4MB** heap before and after; this excludes WASM memory. Three workspace-ready samples were **416, 360, 340ms**. These are one local browser run, not live Vercel measurements.

The production-compatible browser set passed **55/55** against the final local `dist` in **1.9 minutes**, with **zero page errors** during the docking and nested split stress flows. It covers the axe audit, product identity and cross-view continuity, mobile sizing, shared sidebar and terminal behavior, formatter and diagnostics flows, static-host deep routes, project backup/recovery and template lifecycle, workspace editing/preview, and window-management operations. This verifies supported user-level paths against the built app; it does not execute the fourteen dev-only harness cases that import Vite `/src` modules directly. The local static-host run also does not verify Vercel deployment or live provider integrations.

## Hosted release verification — 2026-12-22

PR [#21](https://github.com/jakerslam/Runium/pull/21) merged as `c24d5ee`. The main release workflow published build 201 and the Vercel alias passed 54 supported browser checks. The live sample measured 1,906,191 encoded JavaScript bytes across 13 assets, 42ms visible paste, 27.7ms paste handling and 34.4ms to paint. Heap remained at 56.8MB. The sample is one Chromium run and excludes WASM memory. See [production verification](production-verification.md) for release and Pages evidence.

### Editor workflow comparison

Runium was exercised in the rendered browser with a 12-file project. The reference behaviors below come from the [VS Code interface guide](https://code.visualstudio.com/docs/editing/getting-started/userinterface), [custom layout guide](https://code.visualstudio.com/docs/configure/custom-layout), and [Replit editor guide](https://docs.replit.com/features/editor/editor-and-tools). These are documentation comparisons, without authenticated competitor timing.

| Workflow | Reference behavior | Runium behavior and remaining differences |
|---|---|---|
| Open and switch | VS Code opens files in the active group. Replit opens files in a pane. | Explorer opens or selects an existing tab in the active group. |
| Close | Both offer tab close actions. | Inactive close preserves selection and active close selects a neighbor. |
| Split | VS Code supports directional groups. Replit panes can contain different tools. | Explicit right/down splits create editor groups; utility panels retain their own docking. |
| Rearrange | Both support moving tabs between areas. | Drag between groups or use the tab menu. Keyboard reordering is available within a group. |
| Restore | Layout customization is available in both. | Project tab order and selection survive reload. Closed-tab history is scoped to the mounted group. |
| Large projects | VS Code exposes Open Editors. Replit provides project search. | Explorer and Quick Open provide navigation. A dedicated Open Editors list remains a difference. |

### Local companion connectivity

The default-port foreground flow now discovers the companion and uses a fresh local approval. The scripted replay removed one startup command and one code entry. Browser loopback permission remains a blocker in unattended deployed HTTPS tests. Detached startup still needs manual pairing. See the [connectivity assessment](companion-connectivity.md) for measurements, security boundaries, browser results and distribution decisions.
