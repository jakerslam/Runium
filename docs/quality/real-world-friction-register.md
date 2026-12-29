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

## R9 — ZIP import conflict asks users to type a choice (resolved in production)

- **Project/workflow:** Import a full-project archive into a newly created project.
- **Reproduction:** Import a ZIP with `index.html` into a fresh blank project that already has its starter `index.html`.
- **Expected:** The conflict dialog makes it clear whether the archive will replace the starter project, skip matching files, or keep both versions.
- **Actual:** At baseline, Runium prompted users to type `replace`, `skip`, or `keep-both`; keeping both renamed the imported entry file to `index (2).html`.
- **Impact/frequency/severity:** One extra decision and an easy-to-miss filename change during archive transfer; P3.
- **Root cause:** A generic text prompt handles import conflict choices.
- **Correction:** Replaced the typed prompt with a path-specific accessible dialog. Users can replace, skip, or keep both for each conflict, cancel without changing the project, and opt into applying a choice to remaining conflicts. Replace explains that it overwrites the named file; batch application starts unchecked and focus starts on Keep both.
- **Regression coverage:** `codeStudioProjectImports.test.ts` covers mixed per-file choices. `e2e/workspace.spec.ts` imports a ZIP through the visible Explorer control, verifies mixed decisions and apply-to-remaining, and checks cancellation without mutation. The Runium-in-Runium workflow now applies Keep both to all conflicts through the dialog.
- **Verification:** Focused Chromium conflict replay passed (1/1). PR #30 release browser suite passed (103 passed, 1 credential-gated skip); PR #31 release browser suite passed (104 passed, 1 credential-gated skip). Production conflict choice and cancellation replay passed 1/1 at `1260987`, then again 1/1 at `080cec3`.

## R10 — Vercel rate-limited the merged release deployment (resolved)

- **Project/workflow:** Publish the final quality closure release to the public Runium production alias.
- **Reproduction:** Merge PR #26 (`3df870611002e07391671c313efcd219b22f8d94`) to produce merge commit `aacb9f7e717807603b40a66332f55c29b989995d`; inspect its GitHub commit statuses and the public `https://runium.vercel.app/` bundle.
- **Expected:** Vercel deploys the merged commit to the production alias after the release workflow passes.
- **Actual:** The Vercel commit status for PR #26 merge `aacb9f7` initially failed with “Deployment rate limited — retry in 24 hours,” while production still contained `fb03a66`. Docs-only PR #27 then merged as `a885fe1`; its Vercel deployment completed successfully. The diff from `aacb9f7` to `a885fe1` changes documentation only, so the PR #26 application tree is deployed.
- **Impact/frequency/severity:** Delayed publishing this release and its production smoke replay by about seven hours; P1 release gate while active, now resolved.
- **Root cause:** Vercel’s deployment rate limit for the connected project/account. The status links to Vercel’s plan upgrade prompt.
- **Correction:** The follow-up main deployment succeeded without a plan or account-security change.
- **Regression coverage:** PR #26 GitHub release workflow passed unit, browser acceptance and archive/release jobs; GitHub Pages passed. PR #27 release and Vercel deployment checks passed.
- **Verification:** Main merge `080cec3` is deployed. Production ZIP export and Project Options dismissal each passed once; Tailwind compiled and rebuilt arbitrary width/color utilities in seven consecutive reruns after one initial stale-preview result (R11). Stop Preview passed 3/3 at `1c15289`, 1/1 at `7d21fa8`, and again 1/1 at `080cec3`.

## R11 — Tailwind production replay returned the previous preview once

- **Project/workflow:** Verify Build-time CSS in the deployed workspace after changing an arbitrary-width utility.
- **Reproduction:** In the production UI, build `w-[173px] bg-[#123456]`, edit the HTML to `w-[211px]`, then press Run.
- **Expected:** The preview switches to the edited content and computes a width of 211px.
- **Actual:** The first production replay kept the previous `Compiled Tailwind` content for five seconds after Run. Two immediate reruns and five additional consecutive runs then passed and showed the updated preview.
- **Impact/frequency/severity:** One-off extra verification cycle; no repeated user-facing failure was established; P3.
- **Root cause:** Unknown. The stale result did not reproduce in seven subsequent attempts.
- **Correction:** No product code change; reran the visible production workflow through fresh Playwright contexts.
- **Regression coverage:** Existing `e2e/tailwind-acceptance.spec.ts` test, executed against the public production alias.
- **Verification:** Seven consecutive production reruns passed after the initial result. Track if the stale preview recurs; it is not currently a release blocker.

## R12 — Stop Preview automatically restarted after the auto-run debounce (resolved)

- **Project/workflow:** Advanced Dev preview controls when the user clicks **Stop Preview**.
- **Reproduction:** With Auto-run enabled, load a project, click **Stop Preview**, and wait longer than the 400 ms run debounce.
- **Expected:** The preview remains stopped until the user clicks **Run preview**, including after source edits made while it is stopped.
- **Actual:** Changing `previewStopped` retriggered the auto-run effect. Its fallback branch called `setPreviewStopped(false)` after the debounce and remounted the iframe. Editing source while stopped could also schedule an automatic resume.
- **Impact/frequency/severity:** A direct Stop action did not reliably stop preview execution; the user could not keep code paused while editing; P1.
- **Root cause:** The auto-run effect depended on `previewStopped` and its fallback branch resumed the preview unconditionally.
- **Correction:** The effect now exits while stopped and no longer treats a stop-state change as an auto-run trigger. Explicit Run resumes the preview; live edits still auto-run.
- **Regression coverage:** `e2e/workspace.spec.ts` — “stopped preview stays stopped until Run and auto-run still updates a live preview”. It waits past the debounce, edits while stopped, then explicitly resumes and edits again while live.
- **Verification:** Local Playwright regression passed (3/3), as did the exact `1c15289` production replay (3/3). The same regression passed 1/1 on production at `7d21fa8`, `1260987`, and `080cec3`.

## R13 — Runium self-import dogfood archive exceeded the import limit (resolved)

- **Project/workflow:** Import the tracked Runium repository into a blank project during the visible IDE self-edit acceptance test.
- **Reproduction:** Create a ZIP with `git archive HEAD` and import it. The archive includes screenshot-heavy design and quality evidence directories.
- **Expected:** The source project imports, then the test edits a source file through the visible IDE.
- **Actual:** The importer correctly rejected the archive because its expanded size exceeded the 10 MiB limit. The test waited for a conflict-choice prompt while the actual modal reported the size limit.
- **Impact/frequency/severity:** The self-dogfood release test failed and delayed the release gate; no user project behavior defect was found; P2 verification friction.
- **Root cause:** The test bundled design evidence images although it only needs source files, test fixtures, and root project metadata.
- **Correction:** The test now archives `src`, `e2e`, `pnpm-lock.yaml`, `README.md`, `package.json`, and `index.html`; this keeps the file count above 200, preserves its 2 MiB preview-limit assertion, and stays within the importer limit.
- **Regression coverage:** `e2e/runium-in-runium.spec.ts` imports the filtered archive, chooses Keep both for the expected `index.html` conflict, edits source, and checks source-limit diagnostics.
- **Verification:** The corrected test passed locally, in PR #29 CI, the PR #29 main release workflow, and production replays at `1260987` and `080cec3`.

## R14 — New Python starter contained literal line-break escapes (resolved in production)

- **Project/workflow:** Create a Python project from Project Options and run `main.py` without editing it.
- **Expected:** The starter prints “Hello from Runium Python”.
- **Actual:** The starter stored literal `\\n` sequences, so Python parsed it as one invalid line.
- **Impact/frequency/severity:** Every new Python project started with a syntax error; P1 onboarding defect.
- **Root cause:** The starter string used escaped backslashes rather than actual newline characters.
- **Correction:** PR #30 stores real source line breaks in the starter.
- **Regression coverage:** `playgroundProcessing.test.ts` checks the source line breaks, and `python-runtime.spec.ts` runs the unedited starter.
- **Verification:** PR #30 main release checks passed. The Python runtime/curriculum suite ran the unedited starter successfully on production at `1260987` and `080cec3`.

## R15 — Project rename lacked an action-specific dialog label (resolved in production)

- **Project/workflow:** Rename the active project from Project Options.
- **Reproduction:** Open Project Options and choose **Rename**.
- **Expected:** A Runium-styled accessible dialog identifies the action and project-name field; confirming updates the project without opening a browser JavaScript prompt.
- **Actual:** The flow already used the Runium modal, but its generic “Enter a value” title and “Value” field label did not identify the action clearly.
- **Impact/frequency/severity:** Routine project management felt generic; P3.
- **Root cause:** The shared prompt API always assigned a generic title and field label.
- **Correction:** PR #31 gives project rename the explicit “Rename project” title and “Project name” field label while keeping the shared accessible modal.
- **Regression coverage:** `e2e/workspace.spec.ts` renames through visible controls, checks the accessible dialog and result, and fails if a browser JavaScript dialog appears.
- **Verification:** Local focused browser regression and isolated production replay both passed (1/1) on merge `080cec3`.

## Gates observed but not product defects

- Authenticated CodePen editor access returned HTTP 403 in the prior review; the public documentation remains available and no access control was bypassed.
- Live Vibe Code generation requires an authorized server-side provider credential. Deterministic fixtures are clearly labeled and do not establish live-provider behavior.
- Physical touch, screen-reader and long-duration memory checks require environments not available in this Chromium run.

## Vibe Code campaign additions — 2026-12-22

### R14 — Vibe Code depended on a server-owned OpenAI secret (resolved)

- **Project/workflow:** First-run Vibe Code setup and model selection.
- **Reproduction:** Open Vibe Code without a configured server environment secret. The composer could not send and the old setup offered no place to use a user's provider key.
- **Expected:** A user can configure a supported provider in the product and see which models are available.
- **Actual:** The connection depended on one server-side OpenAI key and a hard-coded model set; an unconfigured deployment had no user recovery path.
- **Impact/frequency/severity:** Blocks all Vibe requests in deployments without the operator's OpenAI secret; P1 for Vibe use.
- **Root cause:** The boundary represented an operator-managed OpenAI account rather than a project-neutral BYOK flow.
- **Correction:** Added app-owned Provider settings for OpenAI and Ollama Cloud, dynamic model listing, optional model test, and a same-origin fixed-host relay. Keys remain in tab memory and clear on reload.
- **Regression coverage:** API fixtures verify fixed destinations, key forwarding without echo, no-server-key status and bounded model catalogues. Playwright uses a synthetic key and checks it is absent from local storage and cleared on reload.
- **Verification:** Local fixture/type checks pass. Live provider access remains pending a user-entered key in the UI; no live connection is claimed.

### R15 — Model selection advertised models that were not discovered from the account (resolved)

- **Project/workflow:** Choose a model for a user's provider account.
- **Reproduction:** Inspect the previous static model selector when using a different account/model catalog.
- **Expected:** Show IDs returned by the selected provider account and distinguish model listing from feature support.
- **Actual:** The selector used a fixed catalog and could not reflect provider availability.
- **Impact/frequency/severity:** Could present unusable IDs or hide usable IDs; P2.
- **Root cause:** The earlier adapter treated a short allowlist as provider capability information.
- **Correction:** Fetch provider model IDs through the fixed OpenAI-compatible endpoint, bound the response at 1 MiB and 500 IDs, and label IDs as identifiers only. No context window, modality, tooling, reasoning or pricing is inferred.
- **Regression coverage:** API route fixtures exercise model filtering, duplicate handling, fixed destinations and oversized catalog rejection; browser fixtures check selector selection.
- **Verification:** Local unit and browser fixtures pass. Account-specific live model discovery is unverified.

### R16 — A failed or stopped response could leave a misleading partial turn (resolved)

- **Project/workflow:** Stop or retry a streamed response.
- **Reproduction:** Stop mid-request or make a provider request fail after the user submits a prompt.
- **Expected:** The user can tell no complete answer was committed and can retry without losing the prompt.
- **Actual:** An incomplete message pair could remain in the thread and make follow-up context misleading.
- **Impact/frequency/severity:** Confusing conversation recovery and possible prompt loss; P2.
- **Root cause:** The request lifecycle did not restore the composer/thread snapshot on interruption.
- **Correction:** Failed and stopped requests remove the incomplete pair, retain the draft for retry, and avoid recording a false completed turn. Jump-to-latest appears when the user is reading older messages.
- **Regression coverage:** Dogfood browser test covers stop, prompt restore, failure and retry; cancellation fixture delays the response deterministically.
- **Verification:** Local Playwright replay passes. Real network disconnection behavior remains subject to live-provider verification.

### R17 — Accept-all could apply a subset before finding a stale proposal (resolved)

- **Project/workflow:** Accept a coordinated multi-file/dependency proposal.
- **Reproduction:** Change a target file after generation while another proposal in the same group remains valid, then accept the group.
- **Expected:** All proposals apply against the same current project revision or none do.
- **Actual:** Sequential acceptance could apply earlier items before a later item reported a conflict.
- **Impact/frequency/severity:** Leaves a coordinated feature partially applied; P1 when files depend on one another.
- **Root cause:** Group acceptance called the per-file mutation path one proposal at a time.
- **Correction:** Preflight all operations against a cloned project, verify baselines and collisions, then publish one project update after a single recovery checkpoint.
- **Regression coverage:** Unit fixture proves a concurrent conflict leaves the original project unchanged; browser MarketDemand accepts three coordinated files as one group.
- **Verification:** Local tests pass; production replay is pending release.

### R18 — Model-generated paths could use ambiguous normalized segments (resolved)

- **Project/workflow:** Review and apply a model file proposal.
- **Reproduction:** Return an empty segment, `.`/`..` segment, leading/trailing spaces or a backslash in a proposal path.
- **Expected:** Reject paths that do not identify one canonical relative Runium project path.
- **Actual:** The first path filter rejected absolute paths and traversal but did not reject every ambiguous segment form.
- **Impact/frequency/severity:** Inconsistent path matching or bypass of intended file identity; P1 security review finding.
- **Root cause:** Validation checked traversal and protected names but not normalized path shape.
- **Correction:** Require non-empty, trimmed relative slash-separated paths with no empty, `.` or `..` segment, both when parsing and again during batch apply.
- **Regression coverage:** Unit cases cover each rejected form and a directly constructed malformed batch proposal.
- **Verification:** Local unit/type checks pass; browser batch replay is covered by the existing review workflow.

### R19 — Code examples had no one-click copy affordance (resolved)

- **Project/workflow:** Copy an assistant-provided source example from a conversation.
- **Reproduction:** Ask for a fenced code example and attempt to copy its text.
- **Expected:** The code block exposes a labeled Copy control that copies source without Markdown fences.
- **Actual:** Code was rendered with syntax highlighting but had no copy action.
- **Impact/frequency/severity:** Extra selection friction, especially on mobile; P3.
- **Root cause:** Presentation work covered formatting and token colors but not a code-block action.
- **Correction:** Added a per-block Copy button with success feedback and clipboard failure feedback.
- **Regression coverage:** Browser fixture grants clipboard access and checks exact copied text.
- **Verification:** The full candidate browser suite passed 107 tests with one credential-gated skip; fixture-driven code-block copy is included.

### R20 — Broad security override broke the Svelte starter (resolved)

- **Project/workflow:** Rebuild and preview the multi-file Svelte starter after dependency audit remediation.
- **Reproduction:** The first audit fix overrode the Svelte package to the latest compatible 5.x release (5.63.0), while the example project manifest still requested Svelte 5.39.6. Compile the fixture and expect its interactive “Save Atlas” control.
- **Expected:** Security updates preserve the existing supported project workflow.
- **Actual:** The preview did not render the expected Svelte app; the test timed out waiting for its control.
- **Impact/frequency/severity:** Broken included starter after upgrade; P1 release gate.
- **Root cause:** A broad minimum-version override pulled a newer compiler/runtime pair than the checked-in starter manifest and existing browser fixture had exercised.
- **Correction:** Pin Runium's Svelte dependency to patched 5.55.7, narrow the override to that version, and update the Svelte starter package declaration to the same version.
- **Regression coverage:** Svelte multi-file preview/export acceptance plus Python and Vibe provider-dialog tests reran after the pin.
- **Verification:** The full candidate browser suite passed 107 tests with one credential-gated skip, including Svelte, Python and provider configuration workflows.

### R21 — Static website essentials were omitted from build ZIPs (candidate fix)

- **Project/workflow:** Prepare an optional website starter for source export and static publication.
- **Reproduction:** Place a favicon, `robots.txt`, web manifest and sitemap under the documented `public/` path, then use Project Options → Export build and inspect `dist/`.
- **Expected:** Source ZIP keeps authored paths, and build ZIP includes the generated pages plus explicitly public static files at deploy-root paths. A sitemap is generated only after a user confirms an HTTPS deployment URL.
- **Actual:** Source ZIP and GitHub Pages publication preserved `public/` files, but build ZIP included generated HTML only. There was no Website Starter or visible sitemap generation path.
- **Impact/frequency/severity:** Affects deployable website projects when they use standard metadata/robots files; P2 because a developer can hand-copy these assets or use source ZIP.
- **Root cause:** Build archive assembled only `src/` and generated HTML pages; a general coding starter intentionally had no website-specific files.
- **Correction:** Added an optional Website Starter, a confirmed-URL sitemap action that preserves an existing sitemap, and `public/`/binary static-file copies into `dist/` build archives.
- **Regression coverage:** `website-essentials.spec.ts` uses visible template, sitemap, source ZIP and build ZIP controls; `websiteSitemap.test.ts` covers HTTPS/path/404 validation; template tests preserve Vanilla and Blank choices.
- **Verification:** Focused UI replay passed 1/1 with source/build archive inspection. The full candidate browser suite passed 107 tests with one credential-gated skip; all 334 unit tests across 75 files passed, typecheck and production build passed, and `pnpm audit --prod` reported no known vulnerabilities. Exact production replay remains release-gated.

### R22 — ZIP imports discarded root application files when `src/` existed

- **Project/workflow:** Import the exact Dogfood IV React dashboard archive with a root `index.html`, `App.tsx`, stylesheet and package manifest plus nested `src/` modules.
- **Reproduction:** Import `docs/quality/dogfood-iv-evidence/dashboard.zip`; its root document references `./App.tsx`, which imports `src/components/Metric.tsx` and `src/data.ts`.
- **Expected:** Preserve all supported files and original paths, select the actual document-referenced entry point, compile it, render it, and retain source through save/export/reimport.
- **Actual:** A generic `src/` heuristic removed root application files and flattened nested source paths, leaving the entry references broken and the dashboard preview blank.
- **Impact/frequency/severity:** Real multi-file projects with mixed root and nested files could not render after import; P1 release blocker.
- **Root cause:** Import eligibility and path rewriting were inferred from the presence of a `src/` directory rather than archive format and document references.
- **Correction:** Preserve project paths, detect the CodePen source form explicitly for entry selection, and resolve script entry points from HTML references for both lockfile and browser projects.
- **Regression coverage:** Exact dashboard ZIP manifest, dependency, path and entry assertions; lockfile project path/entry regression; browser rendering and filtering; save, reload, source export and reimport.
- **Verification:** 13 focused importer tests pass; all 20 preview-layout checks pass; the exact dashboard save/reload/export/reimport workflow passes. The full browser suite passed 175 tests with 7 credential-gated skips; TypeScript and the production build pass.

### R23 — Terminal host fell below its minimum after layout proportion changes

- **Project/workflow:** Open the terminal inside Advanced Dev after applying the default panel proportions used to preserve preview expansion.
- **Reproduction:** Start at 1440×900 and open the Terminal panel; CI measured a 71.86px host against the existing greater-than-80px requirement.
- **Expected:** Keep preview expansion while retaining a usable terminal host.
- **Actual:** The terminal host rendered too short for practical commands and output.
- **Impact/frequency/severity:** Advanced development terminal unusable after workspace restore; P1 release blocker.
- **Root cause:** The changed default height proportion and minimum were too small for the Dockview group and terminal chrome.
- **Correction:** Restore the prior default sizing rule with a 280px minimum while keeping the preview expansion behavior.
- **Regression coverage:** Existing `terminal-quality.spec.ts` height assertion remains unchanged and is exercised with realistic command, paste, session and file workflows.
- **Verification:** `terminal-quality.spec.ts` and the complete browser suite pass with the original greater-than-80px assertion.

### R24 — Import compatibility prompt was mistaken for a file conflict

- **Project/workflow:** Import a repository ZIP containing many files that already exist in the open project and apply one decision to the remaining conflicts.
- **Reproduction:** Open the Resolve import conflict dialog and check “Apply this choice to all remaining conflicts.”
- **Expected:** Review compatibility guidance first, choose to preserve the imported source, then resolve any actual file conflicts.
- **Actual:** A compatibility choice dialog and a file conflict dialog shared the title “Resolve import conflict.” The test matched the first dialog, which correctly had no bulk-conflict checkbox.
- **Impact/frequency/severity:** Confusing dialog labeling hid the distinction between an import safety choice and a file overwrite choice; P2 workflow clarity and test reliability.
- **Root cause:** `studioChoose` gave every choice dialog the same default title, including the new imported-project compatibility prompt.
- **Correction:** Give the compatibility prompt its own “Review import compatibility” title and make the test accept that source-preserving choice before locating the conflict checkbox.
- **Regression coverage:** `e2e/runium-in-runium.spec.ts` asserts the compatibility message and choice, then checks the bulk decision in the distinct conflict dialog.
- **Verification:** Focused local replay and the full PR #83 release workflow passed. PR #83 merged as `5bda6a9`.

### Release verification

PR #82 merged as `b7466ac`. Its release and layout workflows passed. On the GitHub Pages deployment of that revision, the exact dashboard archive rendered and the metric search filtered correctly without runtime exceptions. Vercel production deployment was blocked by the free daily deployment quota (HTTP 402); the Vercel production deployment remained on `df48daa` at verification time. Native execution remains private, the original native installation failure remains unconfirmed, and production feedback configuration remains a separate owner action.

### R25 — Preview failures lacked a complete local report

- **Workflow:** Diagnose an imported project that fails to compile or throws in the preview.
- **Cause:** Build output and console logs were available separately, but the workspace did not retain the file manifest, selected entry and rendered document together.
- **Correction:** Capture a bounded local report on failure. Preview tools can download the last report with compiler and dependency errors, console messages, runtime exceptions and the rendered iframe. A previous preview is marked as such; scripts, styles and password values are excluded from the document snapshot.
- **Coverage:** Browser regressions import a missing module and a throwing application, then inspect the downloaded reports.

### R26 — A manual run could replace a live preview

- **Workflow:** Import a project, run it, and interact with its controls immediately.
- **Cause:** A pending automatic build could replace the manually started iframe with the same source, losing input state.
- **Correction:** Skip the redundant build and disregard automatic updates superseded by a manual run. Preserve newer editor changes when React commits an earlier keystroke.
- **Coverage:** The dashboard replay checks document and filter continuity across the debounce window; the editor continuity replay checks the edit before and after switching files.

## Visual core campaign — inspector density and identity

- **Project / workflow:** Studio Atlas, Visual Dev selection and inspector; React template, shared JSX editing.
- **Expected:** Clear values, stable selection per rendered instance, and Escape cancellation.
- **Observed:** Independent review found crowded values, shared JSX keys conflating instances, and a cancellation race. SVG viewBox edits could duplicate an attribute.
- **Severity / frequency:** P2 inspector and selection friction; P1 for ambiguous source transformations. Observed in review, not measured in production.
- **Reproduction:** Select repeated JSX instances with Shift; edit an SVG viewBox; press Escape after typing into a numeric field.
- **Workaround:** Use source editing for ambiguous changes.
- **Correction:** Track runtime instance IDs separately from source references, normalize SVG attribute locations, guard cancelled input, round displayed numeric precision.
- **Verification:** Core source regressions and Visual Dev browser tests; independent screenshot review found improved legibility with a remaining density tradeoff. See [campaign report](visual-dev-core-completion.md).
