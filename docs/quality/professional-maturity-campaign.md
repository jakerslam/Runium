# Professional maturity campaign

## Release scope

This increment addresses legacy project recovery, narrow Visual Dev workspace geometry, and local commit validation. The feature freeze remains in force. The 99% friction reduction target has not been measured.

## Evidence and maturity

The previous assessment is in [Product maturity register](product-maturity-register.md). Scores below are deliberately unassigned until a comparable task benchmark exists. The campaign weights are workflow completeness 20%, integrity 20%, interaction quality 20%, performance 15%, interoperability 10%, craftsmanship 5%, accessibility 5%, and onboarding 5%.

| Dimension | Current evidence | Score |
| --- | --- | --- |
| Workflow completeness | Cross-view and studio workflow browser suites | Unknown |
| Integrity | Migration fault injection and Git reload tests | Unknown |
| Interaction quality | Narrow canvas geometry regression | Unknown |
| Performance | No comparable timed task in this increment | Unknown |
| Interoperability | Cross-view browser tests | Unknown |
| Craftsmanship | Visual Dev panel review | Unknown |
| Accessibility | Visual Dev automated checks in light and dark | Unknown |
| Onboarding | No fresh benchmark in this increment | Unknown |

## Friction register

| Priority | Workflow and reproduction | Expected / observed | Cause and resolution | Evidence and limits |
| --- | --- | --- | --- | --- |
| P1 | Start with both legacy local storage and IndexedDB projects, delete projects, reopen | Deleted projects should stay deleted. Legacy data could be imported again when the database became empty. | Reconcile legacy backups before use and track imports by content. Preserve divergent copies. | Migration unit tests cover failures and changed backups. Browser migration and older-tab behavior still need verification. Frequency and time cost unknown. |
| P2 | At 1024px open Visual Dev and expand both panels | Canvas should retain useful space. Expanded panels previously reduced its width. | Present panels over the canvas at narrow widths, keeping desktop resizing at wider widths. | Browser geometry assertions pass. Panels can obscure canvas edges until collapsed. Time and interaction savings not measured. |
| P2 | Commit with a nonconventional message, then push to main | Contributor should see the policy before pushing. CI rejected the message after push. | Optional local hook uses the same validator as CI. Enable with `git config --local core.hooksPath scripts/git-hooks` after checking existing hooks. | Disposable Git repository tests cover rejection and acceptance. Existing commits are not rewritten. |

## Repeatable benchmark queue

Run the same disposable projects and browser settings before and after each increment. Record completion, elapsed time, interactions, errors, workarounds, and resulting source. Compare only matched runs.

| Assignment | Verification status |
| --- | --- |
| A: Create, edit, preview, reopen and export a website | Studio workflow coverage exists; full timed assignment outstanding. |
| B: Import, edit, commit and push a repository | Git durability coverage exists; authorized live push and timed assignment outstanding. |
| C: Complete a reviewed AI change | Requires an authorized working provider and recorded usage. |
| D: Refine responsive source in Visual Dev | Visual workspace browser suite covers source persistence, layout and themes. |
| E: Interrupt writes and recover | Git transaction browser tests and migration unit tests cover selected failures. |
| F: Switch all compatible views | Cross-view browser coverage exists; full timed assignment outstanding. |
| G: Navigate and edit a larger project | Timed large-project assignment outstanding. |

## Release gates

Run type checking, unit tests, the production build and relevant browser suites. Check the exact production Git SHA through the hosting provider and smoke test the deployed app. A passing local suite alone does not establish deployed health. External recurring developers, professional design review, live provider benchmarking and a measured friction baseline remain outstanding.

## Local release verification

The clean release worktree passed 658 unit tests with one skipped, 32 browser tests with three optional durability benchmarks skipped, and the engineering health checks. The production build passed with existing bundler warnings about large chunks and browser externalization. TypeScript passed in the build. Browser tests ran with two workers and covered Visual Dev, cross-view navigation, preview failures, persistence and Git durability.

Independent source review accepted the migration with the older-client race documented in the [incident register](durability-incidents.md). Independent UI review found no blocking issue with the narrow panel change. Neither review constitutes an independent professional usability benchmark. A hosted smoke test and exact deployment identity must be checked after publishing.

## Replay and release feedback

At a 1024 × 768 viewport, opening Properties reduced the canvas from 942px to 728px at `59f3463`. The corrected overlay keeps it 952px wide. The first overlay revision clipped the panel because it remained assigned to a grid column. The fix resets that assignment and tests the panel width and position. One local Chromium interaction took 68ms before and 49ms after, including automation overhead. These single samples do not establish a latency improvement. See [before](evidence/professional-maturity/visual-before.png) and [corrected after](evidence/professional-maturity/visual-after.png).

The production build benchmark at `4b034e8` measured 15 view switches, median 43.8ms and maximum 62.4ms, with a 2000-line paste reaching preview in 865.7ms. The script reports browser timing limitations. Vercel production at `4b034e8` returned HTTP 200, switched all four views and retained the 952px canvas without page errors.

The full browser CI run for `4b034e8` passed 364 tests and skipped 26, but failed four Pro Dev tests. Legacy imports rejected TypeScript and JSON language labels. The follow-up accepts those historical labels and maps them to the current editor categories without changing file contents or names. The affected browser tests and migration tests passed on replay. Full CI for the follow-up is required.
