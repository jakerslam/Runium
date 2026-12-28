# Pro Dev professional workflow and craftsmanship

## 1. Starting baseline

The campaign began at `8a4c6c3`. During verification, PRs [#217](https://github.com/jakerslam/Runium/pull/217) and [#215](https://github.com/jakerslam/Runium/pull/215) merged. The integrated baseline was `a3e2519` on `origin/main`. The subsequent `2bba642` release metadata was merged into the work branch. The work is on `codex/workbench-vibe-polish` alongside the coordinated Vibe changes. The previous local UI changes were retained. Code Mode remains experimental and read only.

Reviewed the Pro Dev Power implementation, [local finalization](local-development-finalization-closure.md), [daily driver](daily-driver-readiness-siege.md), [product cohesion](product-readiness-cohesion-siege.md), [performance](campaign-performance.md), and [owner feedback](user-feedback.md). The existing workbench uses Dockview, CodeMirror, local project persistence, a bounded browser terminal, and existing language services. The [owner application](https://runium.vercel.app/) was opened in an isolated browser session and Pro Dev was exercised with a disposable local project. [Owner application capture](evidence/pro-dev-siege/owner-accessible.png). That deployment does not include this branch.

## 2. Friction register

| Priority | Observation | Resolution |
| --- | --- | --- |
| High | Path labels did not provide direct parent navigation. | Add keyboard-dismissable breadcrumb menus using file metadata. |
| High | Quick Open mixed path and filename matches and omitted useful recent-file weighting. | Rank filename matches first, use recency for ties, and bound results. |
| High | Git inspection made changed files difficult to distinguish and diff review lacked orientation. | Separate changed and unchanged files and add line numbers, change navigation, and inline or split review. A full-size review dialog provides space for side-by-side inspection. |
| High | Problem messages and locations competed for space. | Use a responsive row layout and clear obsolete diagnostic results on revision changes. |
| Medium | Source focus required manual panel manipulation. | Reuse Dockview maximize with a reversible command. |
| Medium | Agent investigation could lose the selected source or overwrite a draft. | Queue explicit, revision-validated context references into the existing Vibe conversation. |
| Medium | Light activity selection was visually heavy. | Use black icons, neutral surfaces and a restrained blue indicator. |

## 3. Reference inventory

The comparison is based on publisher documentation. The installed VS Code version was checked locally. The comparison does not claim hands-on sessions in the other products.

- [VS Code navigation](https://code.visualstudio.com/docs/editing/editingevolved) uses path breadcrumbs, semantic navigation and Quick Open. Runium retains its existing language support.
- [VS Code source control](https://code.visualstudio.com/docs/sourcecontrol/staging-commits) separates staged and unstaged changes and provides diff review.
- [IntelliJ recent locations](https://www.jetbrains.com/help/idea/recent-files-and-changes.html) distinguishes recent files, edits and caret locations.
- [Zed navigation](https://zed.dev/docs/finding-navigating) and [project panel](https://zed.dev/docs/project-panel) use compact searchable navigation and keyboard tree movement.

## 4. Implemented refinements

The existing editor, activity bar, Git panel, diagnostics panel and layout engine remain in place. Breadcrumb menus browse files and folders without loading source. Quick Open uses bounded metadata ranking. Editor focus restores the previous arrangement. Git diff review supports line numbers, collapsed context, navigation and side-by-side display. Existing staging and revision safeguards remain responsible for changes.

## 5. Visual evidence

The [before](evidence/pro-dev-siege/before/) and [after](evidence/pro-dev-siege/after/) directories contain paired light and dark captures for the default workbench, Explorer, tabs, diagnostics, Git, diff, terminal, tasks, commands, Quick Open, context menus, focus and large projects. Each uses a 1440 × 900 viewport and the same 210-file project. The source sample comes from the baseline, with five small workflow fixtures. Capture results record any failed steps. Reproduce with `node scripts/capture-pro-siege.mjs URL OUTPUT`.

## 6. Keyboard-first dogfood

The [keyboard and handoff replay](../../e2e/pro-dev-keyboard-handoff.spec.ts) opens files with Quick Open, navigates back through the command palette and toggles editor focus without pointer input after entering Pro Dev. The initial view switch and contextual handoff use a pointer. Explorer and Git context menus remain pointer-oriented in some workflows.

### Shortcut audit

| Operation | Shortcut | Scope and considerations |
| --- | --- | --- |
| Quick Open / command palette | Mod+P / Mod+Shift+P | Workbench. Mod means Command on macOS and Control elsewhere. Browser print may take precedence when the workbench lacks focus. |
| Back / forward | Alt+Left / Alt+Right | Workbench handles these when a history entry exists. Browser navigation remains available otherwise. |
| Save | Mod+S | Workbench saves locally. The browser save dialog is suppressed in the workbench. |
| Definition / references / rename | F12 / Shift+F12 / F2 | Editor focus. Availability depends on language support. Some keyboards require Fn. |
| Editor actions | Shift+F10 | Editor context menu. |
| Format / organize imports | Mod+Shift+F / Mod+Alt+O | Editor focus. Formatting can conflict with browser search shortcuts outside the editor. |
| Preview | Mod+Enter | Editor focus. |

The [command definitions](../../src/runtime/proWorkbenchNavigation.ts) supply palette labels and shortcut hints. Editor-specific bindings live in the CodeMirror integration. Terminal input retains its own key handling, so the Open file toolbar control is used to leave the terminal during the sustained replay. Additional keyboard access for Git context menus remains a backlog item.

## 7. Professional workflow dogfood

The [record](evidence/pro-dev-siege/dogfood.jsonl) samples real Runium and Lyceum source. The replay opened files, inspected symbols, edited a file, reloaded and verified the edit and split layout. Runium had 849 tracked matching files and Lyceum 2,427 at inspection. Each browser project used a bounded 120-file sample. See the existing [Pro Dev replay](../../scripts/dogfood-pro-workbench.mjs). Separate browser regressions cover search and replacement, reviewed refactoring, diagnostics, Git staging, tasks, terminal sessions, preview and recovery.

The [sustained replay](../../e2e/pro-dev-sustained.spec.ts) adds 12 maintenance cycles using the real navigation source and a consumer fixture. It repeats navigation, search, Git inspection, workflow execution, edits, terminal input and preview-file navigation, then reviews a replacement and cross-file rename and verifies the restored edit after reload. The workflow also exercises preview and build steps. The [recorded measurements](evidence/pro-dev-siege/sustained-session.json) include operation timings, Chromium heap samples, worker lifecycle counts and page errors. This is a short automated session and cannot establish long-term memory stability.

## 8. Performance measurements

[Measurements](evidence/pro-dev-siege/performance.json) contain raw samples and median, p95 and worst values for a 253-file project. Warm navigation has 12 iterations. Cold startup and several panel actions have one sample, so their percentiles are descriptive only. Measurements include browser automation and rendering. The development server and machine load affect results. Heap is a single Chromium page measurement, not a sustained memory guarantee. Reproduce with `node scripts/measure-pro-workbench.mjs URL OUTPUT.json`.

## 9. Contextual agent handoff

The source, diagnostic, test and Git actions use the shared Vibe context reference contract. References identify the project, file and content revision and contain bounded excerpts. The existing draft is retained, source is shown as removable context, stale references are rejected before submission, and no inference starts automatically. The keyboard/handoff replay verifies draft preservation. The reference unit tests check identity and revision validation.

## 10. Regression results

The unit suite passed 565 tests with one skipped. Type checking, health checks, the file-size ratchet and the production build passed. Browser regression results and subsequent reruns are recorded below.

## 11. Integrated release status

[PR #218](https://github.com/jakerslam/Runium/pull/218) merged as `401b6d1`. The [GitHub Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52079375717) succeeded. The [public application](https://jakerslam.github.io/Runium/) reported that exact commit in About Runium. The Vercel alias still served the older build during verification and its deployment was rate-limited.

The TypeScript diagnostic fix merged in [PR #221](https://github.com/jakerslam/Runium/pull/221) as `be3bba1`. The Tailwind settings browser test correction merged in [PR #224](https://github.com/jakerslam/Runium/pull/224) as `8500c85`. The [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52084483650) succeeded for `8500c85`.

The hosted smoke ran against `8500c85` in isolated Chromium contexts in Light and Dark mode. It verified Quick Open, search, preview, editing and reload. [Results](evidence/pro-dev-siege/hosted-verification.json), [Light capture](evidence/pro-dev-siege/hosted-light.png), and [Dark capture](evidence/pro-dev-siege/hosted-dark.png) are available. Reproduce with `node scripts/verify-hosted-pro-workbench.mjs URL COMMIT OUTPUT`.

Hosted inspection revealed false TypeScript parser errors on valid source. PR #221 uses the TypeScript language service for inline diagnostics. The regression test verifies valid source and actual errors, and failed against the previous build. The fix passed locally with the formatter and diagnostics acceptance tests and type checking. The deployed build was verified after the fix merged.

The production build reports large chunks and dependency annotation warnings.

## 12. Remaining limitations

Language intelligence depends on the existing supported language services. Browser terminal commands remain bounded and do not provide unrestricted native execution. Diff syntax highlighting and additional keyboard access for contextual actions remain backlog items. Full framework parity, additional editors and hosted execution remain outside scope.

## 13. Owner acceptance

Review the paired captures and the deployed application after the follow-up is released. Exercise a real project with keyboard navigation, source review, task execution, reload and an optional agent handoff. Confirm the activity bar contrast in both themes and the restored layout after exiting focus. Release approval remains with the owner.

## Verification record

All 22 selected browser cases passed against the locally built production bundle from the pushed source. This includes the Vibe context cases and the [cross-file rename replay](../../e2e/pro-dev-refactor.spec.ts) using real Runium source and a consumer fixture. The rename was reviewed before applying the consumer change.

The fresh production build also passed autosave, concurrent-tab conflict, formatting, lazy hydration and export, preview, and the 12-cycle maintenance replay. Explorer persistence now checks the save-state attribute after the redundant saved label was removed. The search panel preserves control height and scrolls results below expanded controls, with a short-viewport browser check.

Both screenshot capture result files report no failed steps. The owner-accessible Pages deployment was checked separately from the local release candidate.

The [full release workflow](https://github.com/jakerslam/Runium/actions/runs/52084242393) on the PR #224 source passed 295 browser tests with 21 skipped. Unit validation, package creation and publishing also succeeded. The application and test sources match `8500c85` and the subsequent documentation-only merge. The Pages production identity and smoke are recorded above. The Vercel status remained rate-limited.

## Campaign conclusion

The supported workflow refinements and TypeScript diagnostic fix are merged and verified on the public Pages deployment. Further IDE parity work is deferred. Owner acceptance remains with the owner.

### Keyboard handoff follow-up

A keyboard-only replay exposed that Quick Open left focus outside the editor. Navigation now transfers focus to the selected editor while preserving its cursor. The regression test checks focus on each open.

The [keyboard diagnostic replay](evidence/pro-dev-siege/keyboard-diagnostics.json) ran against the local development server with two TypeScript files. Six real type errors appeared in both inline diagnostics and Problems, with a median of 888.6 ms and a worst observed 937.1 ms. The replay removed each sample, saved and reloaded with zero pointer actions after entering Pro Dev. These timings include browser automation and development-server overhead. Reproduce with `node scripts/dogfood-pro-keyboard.mjs URL OUTPUT`.

### Final hosted verification

[PR #226](https://github.com/jakerslam/Runium/pull/226) merged as `1af3a54`. The [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/52089674184) succeeded. The [hosted verification](evidence/pro-dev-siege/hosted-final-verification.json) confirmed the exact commit and passed Quick Open, search, preview, and edit/reload in both themes.

The [hosted keyboard replay](evidence/pro-dev-siege/hosted-keyboard-diagnostics.json) completed six diagnostic cycles without pointer actions after entering Pro Dev. Median diagnostic latency was 914.1 ms and the worst observed was 965.5 ms. This small sample includes automation overhead. The [integrated release run](https://github.com/jakerslam/Runium/actions/runs/52089674180) was still running when this record was prepared.

### Release validation record

The Conventional Commit checks on the pushes for PRs #226 and #228 failed because their contributor commits lacked type prefixes. Their pull request titles were corrected. The merged commit messages remain in shared history. The application changes and hosted verification above are unaffected. Future contributor commits should use the repository's Conventional Commit format.
