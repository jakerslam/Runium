# Home sidebar craftsmanship — completion audit

## Scope and method

This extends the [Home sidebar report](home-sidebar-page-parity.md). The baseline
is the integrated Home implementation at `5137d6c`; the candidate is this
change. Screenshots use isolated Chromium contexts and synthetic projects. The
same fixture, viewport and theme are used for each before/after pair. No account
or provider credentials were used. Scores are reviewer judgments, not measured
user satisfaction. Visual, workflow and feature parity are assessed separately.

## Reference tournament

The following are documented product patterns reviewed on December 27. The
review uses vendor documentation and rendered Runium screens; it does not claim
access to every authenticated competitor interface.

| Reference | Visual and workflow lesson | Feature boundary |
| --- | --- | --- |
| [Replit](https://docs.replit.com/build/import-from-providers) | Give creation and import distinct entry points, then ask for source-specific information. | Hosted execution and third-party migrations are outside this scope. |
| [Figma](https://help.figma.com/hc/en-us/articles/14381406380183-Guide-to-the-file-browser) | Use recognizable previews, recents and folders with quick actions. | Shared team libraries are outside local project organization. |
| [Linear](https://linear.app/docs/filters) | Keep task status, filters and detail within easy reach. | Shared team planning and automation require a service. |
| [GitHub](https://docs.github.com/en/get-started/start-your-journey/importing-a-repository-with-github-importer) | Make repository identity, permissions and branch selection explicit. | Live private access requires the user's authorization. |
| [CodePen](https://blog.codepen.io/docs/pens/) | Explain the files and processors behind a starter. | Hosted publishing and collaboration are separate capabilities. |
| [VS Code](https://code.visualstudio.com/docs/configure/settings) | Search individual settings and communicate their scope. | The desktop extension ecosystem is outside scope. |
| [Google Drive](https://support.google.com/drive/answer/2375102) | Separate recoverable deletion from permanent removal. | Cloud synchronization is outside the local workspace. |
| [VS Code extensions](https://code.visualstudio.com/docs/configure/extensions/extensions) | Separate setup actions from verified connection state. | Marketplace installation is outside scope. |

## Page decisions

| Page | Baseline issue | Resolution and verification |
| --- | --- | --- |
| Overview | First-visit guidance and returning work needed to remain distinct. | Retained the welcome, creation/import and view guide; grouped navigation and shared project cards carry through to Library. Captured empty and populated states. |
| Library | Folder discovery and organization required extra menu traversal. | Added direct folder navigation; retained grid/list, selection, sorting, filtering, favorites and contextual actions. Tested folder creation and moving a project. |
| Development | Opening the page could request an unrelated default repository; local task scope was unclear. | Default to local, require explicit GitHub loading and select a project for tasks. Existing task authority, details, status and filters remain. |
| Import | Sources and progress were harder to distinguish. | Group source control and device imports; retain explicit cancellation, branch loading, advanced history and recoverable errors. Tested individual-file import and captured controlled loading and denied-access responses. |
| Templates | Starters looked similar and management actions competed with creation. | Use isolated static previews or source artwork, category icons, searchable descriptions and compact custom-template menus. Preview files and update personal templates from an existing project. |
| Integrations | Categories and setup state were hard to scan. | Group by capability, search names and categories, show prerequisites and distinguish configured from verified. Existing setup and management remain authoritative. |
| Trash | Recovery and permanent deletion needed clear separation. | Show deletion metadata when available, retain restore and explicit permanent-delete confirmation. Verify restore followed by reload. |
| Settings | Category search did not locate individual controls. | Index individual settings, navigate to and focus controls, preserve browser history and local profile scope. Verify search, theme changes and back navigation. |

Shared headers, neutral surfaces, spacing, focus treatments and responsive
navigation unify the pages. Profile export and avatar management remain local.
No registration is required. A dialog focus race found during dogfood was fixed
by initializing and focusing the input before paint.

## Scorecard

Order is visual craftsmanship, functional completeness within scope, workflow
simplicity, cohesion, responsiveness, performance and accessibility. Weights
are 20%, 20%, 20%, 15%, 10%, 10%, 5%. Baseline estimates come from the previous
report and are interpreted against the new paired captures. Scores describe
supported local workflows. Visual scores assess hierarchy, typography,
spacing, theme treatment and interaction consistency independently of features.

| Page | Before | After | Weighted before | Weighted after |
| --- | --- | --- | ---: | ---: |
| Overview | 8/8/8/8/8/8/8 | 9/9/9/9/9/8/8 | 8.00 | 8.85 |
| Library | 8/8/9/8/8/8/8 | 9/9/9/9/9/9/8 | 8.20 | 8.95 |
| Development | 8/8/8/8/7/8/8 | 9/8/9/9/8/8/8 | 7.90 | 8.55 |
| Import | 8/8/8/8/8/8/8 | 9/9/9/9/9/8/8 | 8.00 | 8.85 |
| Templates | 8/8/8/8/8/8/8 | 9/9/9/9/9/8/8 | 8.00 | 8.85 |
| Integrations | 8/8/8/8/8/8/8 | 9/8/9/9/9/8/8 | 8.00 | 8.65 |
| Trash | 8/8/8/8/8/8/8 | 9/9/9/9/9/8/8 | 8.00 | 8.85 |
| Settings | 8/8/8/8/8/8/8 | 9/9/9/9/9/8/8 | 8.00 | 8.85 |

The 9 visual rating reflects the reviewed hierarchy, spacing, restrained
surfaces and theme treatment. Weighted totals remain below 9. Development
retains a denser board and separate remote authorization, and integrations
cannot verify every external service locally. Performance scores of 8 reflect
the limits of a single-machine benchmark and preview-frame costs. Accessibility
scores of 8 reflect automated coverage and keyboard tests, with independent
assistive-technology review still outstanding. These are estimates, not
certification of full feature parity.

## Evidence and verification

[Paired captures](evidence/home-craft-finish/) include all eight pages in Light
and Dark, desktop 1440×900 and phone 390×844, both empty and populated. Examples
include [Library before](evidence/home-craft-finish/before-light-desktop-library.jpg),
[Library after](evidence/home-craft-finish/after-light-desktop-library.jpg),
[Templates after](evidence/home-craft-finish/after-dark-desktop-templates.jpg),
[phone Settings](evidence/home-craft-finish/after-dark-phone-settings.jpg),
[project menu](evidence/home-craft-finish/light-interaction-project-menu.jpg),
[settings search](evidence/home-craft-finish/light-interaction-settings-search.jpg),
[loading](evidence/home-craft-finish/light-import-loading.jpg) and
[error](evidence/home-craft-finish/light-import-error.jpg). Dialog and mobile
navigation captures are included. The error and loading states use a controlled
GitHub response.

The lifecycle browser test creates a starter, imports a file, organizes and
favorites a project, creates a scoped task, inspects integrations, changes
appearance, trashes and restores the project, reloads and reopens it. Additional
tests cover keyboard dismissal, settings history, GitHub coordination and
custom-template management. Automated axe checks cover 32 page/theme/width
combinations. See [results](evidence/home-craft-finish/accessibility.json).
Automated checks do not replace independent screen-reader testing.

[Library benchmark](evidence/home-craft-finish/library-benchmark.json) covers
0, 1, 10, 50 and 300 projects. The 300-project fixture initially renders 60
cards and search narrows the set. Timings are single local browser observations,
not production latency guarantees. Capture timings include deliberate settling
and are not comparable load measurements.

## Remaining boundaries

Visual parity is assessed on the actual local screens. Workflow parity covers
supported creation, organization, import, recovery and settings. Feature parity
with hosted collaboration, publishing, team permissions and extension markets
is intentionally outside scope. Live private GitHub access, external provider
verification and independent assistive-technology review still require
separate environments. Older trashed records may lack a deletion timestamp.

## Reproduction and release

Run the capture scripts against separate baseline and candidate servers using
`BEFORE_URL` and `AFTER_URL` as appropriate. The scripts are
`capture-home-craft-finish.mjs`, `capture-home-craft-interactions.mjs`,
`capture-home-craft-import-states.mjs`, `check-home-craft-accessibility.mjs`
and `benchmark-home-craft.mjs` under `scripts/`. Run typecheck, unit tests,
production build, health checks and the focused browser suite before merging.

## Integration follow-up

The latest main branch changed the Vibe welcome and title menu while retaining
seven assertions for the previous interface. The same seven failures reproduced
on an untouched main worktree. The affected browser tests now assert the current
disconnected welcome and title trigger. All 12 focused Vibe tests pass with
these updated assertions. The 22 focused Home and integration tests, 572 unit
tests, typecheck, production build and health checks also passed locally.
