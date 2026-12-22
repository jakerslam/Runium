# Real-world friction register

Dogfood and verification notes, updated 2026-12-22. Severity: P1 blocks an important task; P2 adds material repeated friction; P3 is an environment or polish note with a usable path forward.

## R1 — Project Options covers Explorer controls

- **Project/workflow:** Market Lens and portfolio setup, Advanced Dev → Project Options → Explorer.
- **Reproduction:** Open Project Options, then try to use **New file or folder** in Explorer.
- **Expected:** A visible outside interaction dismisses Project Options; the next Explorer action is available.
- **Actual:** The large popover overlapped Explorer and remained open until its Close button was used. The covered Explorer click could not reach the control.
- **Impact/frequency/severity:** Small interruption each time the popover is left open; observed during dogfood; P2.
- **Root cause:** Project Options had Escape handling but no document-level outside-pointer dismissal.
- **Correction:** Added outside-pointer dismissal for Project Options and Publish popovers, while treating the portaled RuniumSelect listbox and dialog as part of the interaction so a template option does not dismiss its parent.
- **Regression coverage:** `e2e/workspace.spec.ts` — “Project Options dismisses outside the popover before Explorer actions”.
- **Verification:** Local Playwright regression passed (1/1); after clicking the exposed Save control the popover closes and the Explorer menu opens normally.

## R2 — Project ZIP could be revoked before the browser reads it

- **Project/workflow:** Portfolio portability, workspace backup and revision export.
- **Reproduction:** Click **Download Project ZIP** and observe browser download completion.
- **Expected:** Browser receives a complete ZIP.
- **Actual:** `downloadArchive` revoked the Blob URL synchronously after `anchor.click()`, which can cancel the browser’s asynchronous read.
- **Impact/frequency/severity:** Intermittent loss of the portable project archive; P1 for a backup/export action.
- **Root cause:** Immediate object-URL revocation.
- **Correction:** Defer revocation by one second, matching the existing single-file download lifecycle.
- **Regression coverage:** `e2e/workspace.spec.ts` listens for the download, unpacks it with `fflate`, and checks the source.
- **Verification:** Local Playwright download-and-unpack regression passed (1/1). Recheck the same action on the deployed build.

## R3 — Local portfolio import is gated by browser automation access

- **Project/workflow:** Jacob Haslam portfolio transfer into Runium.
- **Reproduction:** In a clean portfolio project, open Explorer’s add menu and choose **Connect local folder**; alternatively select the local ZIP through automated Chrome upload.
- **Expected:** A native folder picker opens, or the ZIP import completes.
- **Actual:** This connected browser session reports `window.showDirectoryPicker` as unavailable. Its file-upload helper is blocked by Chrome’s extension “Allow access to file URLs” preference. I did not change that browser permission. A separate controlled Playwright UI replay can attach the ZIP through the file input and successfully import it.
- **Impact/frequency/severity:** Blocks importing the local portfolio in this specific automation environment; P2 external gate.
- **Root cause:** Browser File System Access API unavailable in the connected session, plus automation file-upload restriction.
- **Correction:** No product or browser permission was widened. The UI fallback directs users to **Upload Folder** or **ZIP import** when the API is absent.
- **Regression coverage:** `e2e/local-directory-interoperability.spec.ts` — “unsupported local folder access explains the portable import options”; the portfolio archive was imported through Runium’s visible ZIP action in a separate controlled browser replay.
- **Verification:** Fallback and ZIP-import replays passed. The normal connected CUA browser still cannot provide the folder picker or local file chooser; the app’s ZIP import itself works through the controlled browser harness.

## R4 — Portfolio category filtering left hidden case-study details visible

- **Project/workflow:** Jacob Haslam portfolio project cards and their `<details>` case studies.
- **Reproduction:** Choose a category filter while one or more case-study details are open.
- **Expected:** Only matching project cards and their corresponding detail panels remain available; the count announces the result.
- **Actual:** Cards filtered, but their separate details panels remained in the document.
- **Impact/frequency/severity:** Confusing navigation and stale content after a category change; P2.
- **Root cause:** Filter logic only toggled card visibility.
- **Correction:** The local portfolio’s filter logic now hides matching detail panels with their cards, updates a polite live result count, and reveals/open a case study targeted by a direct hash.
- **Regression coverage:** Manual Chromium checks on the loopback site: `tool` showed 1 card/detail, `research` 3, and `all` 4. `node --check script.js` and `git diff --check` passed.
- **Verification:** Local page checks passed at desktop/mobile widths, including direct hash navigation. Local portfolio commit `8515cda` contains the fix and README update; the standalone archive passes `unzip -t`. The portfolio has no remote and is not publicly deployed.

## R5 — Tailwind build output had no source map

- **Project/workflow:** Market Lens React/TypeScript build-time Tailwind and export.
- **Reproduction:** Build Tailwind v4 CSS with authored `@theme` CSS and inspect emitted CSS for a source map.
- **Expected:** Generated CSS retains source mapping for user-authored CSS.
- **Actual:** The project’s browser wrapper returned CSS text without a map.
- **Impact/frequency/severity:** Harder to trace CSS diagnostics and authored styles; P2 compiler usability gap.
- **Root cause:** The old wrapper hid the official compiler’s decoded source-map result.
- **Correction:** Build mode now calls Tailwind’s public `compile` API and `buildSourceMap()`, serializes source-map v3, embeds source content, and caps CSS plus map at 4 MiB.
- **Regression coverage:** Two unit tests plus `e2e/tailwind-build-acceptance.spec.ts` checks a real mapping back to `styles.css` and preserves source content.
- **Verification:** Browser acceptance passed. Latest full-run measurements: 205.9 ms / 50,177 output bytes for the first build and 7.4 ms for a changed-source rebuild. Exact HTML/TSX class-token origins remain unavailable because the scanner returns candidates without offsets.

## R6 — Shell startup emits a stale environment warning

- **Project/workflow:** Local repository commands.
- **Reproduction:** Run a shell command that sources the user’s zsh startup file.
- **Expected:** Quiet shell startup.
- **Actual:** The zsh profile reports a missing shell-local environment file on each command. Builds and tests still complete.
- **Impact/frequency/severity:** Output noise in local tool logs; frequent in this environment; P3.
- **Root cause:** A stale local shell configuration source line, outside the Runium repository.
- **Correction/regression:** Not changed; modifying the user’s shell profile is outside this repository task.
- **Verification:** Command exit statuses and outputs remained valid despite the warning.

## R7 — Full browser suite exceeded local test-runner capacity at five workers

- **Project/workflow:** Complete Playwright browser suite, including Tailwind, Python/WASM and dependency workflows.
- **Reproduction:** Run the full 102-test suite with the machine’s default five Chromium workers.
- **Expected:** Acceptance completes with no unrelated workflow timeouts.
- **Actual:** The first five-worker pass accumulated timeouts across unrelated template, React, completion, and persistence cases while compiler/Python workflows were concurrent. Full runs at two workers pass 101 tests with one credential-gated GitHub test skipped.
- **Impact/frequency/severity:** Adds unreliable release feedback on this local machine; P3 verification friction.
- **Root cause:** High parallel browser load while heavy WASM/compiler suites start together. No single product failure or out-of-memory event was established.
- **Correction:** Playwright now defaults to two workers for a predictable complete local acceptance run.
- **Regression coverage:** The full 102-case Playwright suite.
- **Verification:** The default two-worker full run after the final diagnostics change passed 101 and skipped only the live GitHub credential test.

## R8 — JavaScript projects showed TypeScript-only DOM errors by default

- **Project/workflow:** Import the standalone portfolio ZIP, open it in Advanced Dev, and inspect Problems while using standard JavaScript DOM APIs.
- **Reproduction:** Use `document.querySelector(...)` and read element properties such as `.value`, `.dataset`, or `.hidden` in a `.js` file without `checkJs` in `tsconfig.json`.
- **Expected:** JavaScript syntax/import/lint feedback appears, while TypeScript semantic checks for JavaScript run only when the project opts into `checkJs`.
- **Actual:** Advanced Dev showed TypeScript 2339 errors for normal DOM properties in JavaScript files.
- **Impact/frequency/severity:** The Problems pane filled with noise in a plain JavaScript application; this can recur in everyday browser DOM code; P2.
- **Root cause:** The browser TypeScript language service hard-coded `checkJs: true`, and the supported config subset ignored the project’s `checkJs` setting.
- **Correction:** JavaScript type checking now defaults off and honors an explicit `compilerOptions.checkJs: true`; TypeScript files keep their diagnostics.
- **Regression coverage:** `codeStudioTypeScriptService.test.ts` proves the same JavaScript source is clean by default and checked when `checkJs` is true. A browser UI replay imported the real portfolio archive and rechecked its Problems panel.
- **Verification:** The portfolio preview, images, filters and hidden case-study details worked; after the correction, its Problems panel displayed “No problems found.”

## R9 — ZIP import conflict asks users to type a choice

- **Project/workflow:** Import a full-project archive into a newly created project.
- **Reproduction:** Import a ZIP with `index.html` into a fresh blank project that already has its starter `index.html`.
- **Expected:** The conflict dialog makes it clear whether the archive will replace the starter project, skip matching files, or keep both versions.
- **Actual:** At baseline, Runium prompted users to type `replace`, `skip`, or `keep-both`; keeping both renamed the imported entry file to `index (2).html`.
- **Impact/frequency/severity:** One extra decision and an easy-to-miss filename change during archive transfer; P3.
- **Root cause:** A generic text prompt handles import conflict choices.
- **Correction:** Replaced the typed prompt with a path-specific accessible dialog. Users can replace, skip, or keep both for each conflict, cancel without changing the project, and opt into applying a choice to remaining conflicts. Replace explains that it overwrites the named file; batch application starts unchecked and focus starts on Keep both.
- **Regression coverage:** `codeStudioProjectImports.test.ts` covers mixed per-file choices. `e2e/workspace.spec.ts` imports a real ZIP through the visible Explorer control, verifies a mixed decision plus apply-to-remaining behavior, and checks that cancellation leaves imported files unchanged.
- **Verification:** Focused Chromium conflict replay passed (1/1), including the safe focus assertion. The full browser suite passed 102 tests with one credential-gated skip. Production replay is pending the release deployment.

## R10 — Vercel rate-limited the merged release deployment (resolved)

- **Project/workflow:** Publish the final quality closure release to the public Runium production alias.
- **Reproduction:** Merge PR #26 (`3df870611002e07391671c313efcd219b22f8d94`) to produce merge commit `aacb9f7e717807603b40a66332f55c29b989995d`; inspect its GitHub commit statuses and the public `https://runium.vercel.app/` bundle.
- **Expected:** Vercel deploys the merged commit to the production alias after the release workflow passes.
- **Actual:** The Vercel commit status failed with “Deployment rate limited — retry in 24 hours.” The production bundle still contains `fb03a66`. GitHub release and Pages workflows passed; the exact PR head preview is Ready and its browser UI compiled a changed Tailwind utility and emitted an inline source map.
- **Impact/frequency/severity:** Blocks publishing this release and its production smoke replay; P1 release gate.
- **Root cause:** Vercel’s deployment rate limit for the connected project/account. The status links to Vercel’s plan upgrade prompt.
- **Correction:** No repository change can clear the external quota. Retry after the rate-limit window, or have the project owner decide whether to change the Vercel plan. No plan or account-security setting was changed during this campaign.
- **Regression coverage:** GitHub release workflow passed unit, browser acceptance, archive/release jobs; the Pages workflow passed. The ready PR preview was opened in the authenticated browser and a second Tailwind class edit recompiled successfully. This is preview evidence, not production evidence.
- **Verification:** The limit delayed deployment at the time. GitHub now reports a successful Vercel status for `a885fe15718e067b01fcf56fe3f73050b9bd913b`; the live production DOM reports that exact SHA. This closes the prior release blocker. The current import-conflict candidate still needs its own post-merge production replay.

## Gates observed but not product defects

- Authenticated CodePen editor access returned HTTP 403 in the prior review; the public documentation remains available and no access control was bypassed.
- Live Vibe Code generation requires an authorized server-side provider credential. Deterministic fixtures are clearly labeled and do not establish live-provider behavior.
- Physical touch, screen-reader and long-duration memory checks require environments not available in this Chromium run.
