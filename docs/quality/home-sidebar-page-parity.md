# Home sidebar page parity and craftsmanship

## Scope and method

Reviewed the eight Home navigation pages against the baseline at `2c94125`.
The GitHub import screen is a subsidiary route under Import. This pass preserves
local project, task, connection and profile authority. No new development view,
account system or integration was added.

## Reference audit

These observations use current vendor documentation. They describe documented
workflows and visual patterns, without implying a hands-on review of every
vendor surface.

| Reference | Relevant pattern | Runium assessment |
| --- | --- | --- |
| [Replit editor](https://docs.replit.com/learn/projects-and-artifacts/project-editor) | Project context, live preview and import entry points | Overview already links into projects and import. Simplified the first visit and added view discovery. Full hosted execution is outside scope. |
| [Figma file browser](https://help.figma.com/hc/en-us/articles/14381406380183-Guide-to-the-file-browser) | Recents, folders and file browsing | Library already supports previews, folders, favorites and grid/list. Selection and menus are available locally. Figma team sharing is outside scope. |
| [Linear filters](https://linear.app/docs/filters) | Compact, composable task filters | Development retains its local/GitHub modes, task details and filters. Saved shared views and team workflows are not equivalent. |
| [GitHub imports](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/about-source-code-imports-using-the-command-line) and [Replit import](https://docs.replit.com/build/import-from-providers) | Explicit source and repository selection | Import exposes separate sources and branch choice. Credentials and platform-specific services require separate setup. |
| [CodePen templates](https://blog.codepen.io/docs/pens/) | Built-in and personal starting points | Added searchable starters, file inspection and clear built-in labels. Preview shows source files, not a hosted execution environment. |
| [VS Code extensions](https://code.visualstudio.com/docs/configure/extensions/extensions) | Discover and manage installed capabilities | Integrations distinguish setup from verification. No extension marketplace is offered. |
| [VS Code settings](https://code.visualstudio.com/docs/configure/settings) | Search and explicit setting scope | Added category search to Settings. Search routes to categories, rather than indexing every individual control. |
| Google Drive Trash | Recoverable deletion with explicit permanent deletion | Existing restore and confirmation flows retained; new trash entries show their deletion date. Older entries lack a recorded date. |

## Page audit and improvements

| Page | Baseline deficiency | Change and remaining boundary |
| --- | --- | --- |
| Overview | The integrated homepage already separates first-time and returning users | Preserved its welcome and development-view guide. Shared navigation and selected states now match secondary pages. Recent and favorite projects remain the returning-user focus. |
| Library | Flat navigation and an inappropriate restore action on active selections | Grouped navigation, restricted restore to archived/trash selections, retained search, filters, folder tools and incremental rendering. Folder navigation uses a filter rather than a nested tree. |
| Development | Secondary copy and primary action lost contrast | Use semantic muted text and explicit primary-action foreground. Existing status, priority, assignment, search and task details remain. Shared team management is outside scope. |
| Import | Multiple sources already available but recovery depends on source | Retained explicit source descriptions, cancellation and confirmation. GitHub access requires an authorized account or public repository. |
| Templates | No built-in search or source inspection | Added category-aware search, built-in file previews and labels. Custom templates retain management and import/export. |
| Integrations | Saved Supabase configuration appeared verified | Label it configured and unverified. Existing provider and companion setup remain contextual. |
| Trash | No deletion date and restore also appeared in active library | Record date for new trash entries and show it in cards. Existing items show “In Trash.” Permanent deletion still requires confirmation. |
| Settings | Categories were difficult to discover; avatar contrast was weak | Added keyboard-accessible category search and corrected avatar contrast. Profile remains local. |
| Navigation | Flat item list and inconsistent selected state | Grouped destinations, retained collapsed preference and added Escape dismissal. Page titles follow the selected destination. |

## Before and after scorecard

Scores are reviewer estimates from the rendered baseline and implementation,
using screenshots, workflow tests, accessibility scans and a bounded library
benchmark. They are not independent user ratings. Order is visual craftsmanship,
functional completeness, workflow simplicity, cohesion, responsiveness,
performance and accessibility. Weights are 20%, 20%, 20%, 15%, 10%, 10%, 5%.

| Page | Before | After | Evidence focus |
| --- | --- | --- | --- |
| Overview | 8/8/8/7/8/8/8 (7.85) | 8/8/8/8/8/8/8 (8.00) | First visit, recent projects, guide |
| Library | 8/8/8/7/8/7/7 (7.70) | 8/8/9/8/8/8/8 (8.20) | Search, organization, incremental cards |
| Development | 7/8/8/7/7/8/6 (7.45) | 8/8/8/8/7/8/8 (7.90) | Task persistence, contrast |
| Import | 8/8/8/8/8/8/7 (7.95) | 8/8/8/8/8/8/8 (8.00) | Source selection and branch loading |
| Templates | 7/7/6/7/8/8/7 (7.00) | 8/8/8/8/8/8/8 (8.00) | Search and file inspection |
| Integrations | 8/7/7/8/8/8/7 (7.55) | 8/8/8/8/8/8/8 (8.00) | Honest connection state |
| Trash | 7/7/7/7/8/8/7 (7.20) | 8/8/8/8/8/8/8 (8.00) | Restore, confirmation, deletion metadata |
| Settings | 7/8/6/7/7/8/7 (7.10) | 8/8/8/8/8/8/8 (8.00) | Category search and local profile |

Weighted scores are the weighted sum of those seven values. No page is claimed
to meet the 9/10 target yet. Full feature parity with the reference products is
outside the supported scope. Further improvement needs independent visual review.

## Evidence

[Capture directory](evidence/home-sidebar/) contains real Chromium screenshots
named by revision, theme, viewport and page. Before and after use the same
six-project fixture, 1440×900 desktop and 390×844 phone viewports. Empty-state
screenshots cover both themes and sizes after the change. New-project dialogs
are captured on desktop. Example pairs include
[before Overview](evidence/home-sidebar/before-light-desktop-overview.jpg) and
[after Overview](evidence/home-sidebar/after-light-desktop-overview.jpg),
[before Templates](evidence/home-sidebar/before-dark-desktop-templates.jpg) and
[after Templates](evidence/home-sidebar/after-dark-desktop-templates.jpg).
The development server and browser automation are used for capture. Fixtures
contain no user project data. Mobile navigation is collapsed in page captures.

[Accessibility results](evidence/home-sidebar/accessibility.json) cover all
eight pages in both themes at desktop and phone widths using axe WCAG A/AA
rules. Initial scans exposed low contrast on Development actions and empty
states, profile initials and integration status. These were corrected. The
final scan reports no violations. Automated checks do not replace keyboard
and screen-reader testing.

## Performance

[Library benchmark](evidence/home-sidebar/library-benchmark.json) measures
one cold Chromium context per count, including page load and fixture migration.
The 300-project case renders 60 cards initially. Search narrows the result
without rendering the entire library. These are local observations, not
production latency guarantees. The [capture timings](evidence/home-sidebar/capture-times.json)
include screenshot settling time and are unsuitable for comparing load speed.

## Dogfood and regression checks

The browser suite exercised template discovery, project creation and reopening,
GitHub branch selection with a fixture, folder/favorite organization, backup
round-trip, trash restoration, local task creation and status changes, settings
search, phone navigation and connection setup. Reload persistence is covered
by the task and project lifecycle tests. Live GitHub authentication and
independent screen-reader review remain unverified. No real credentials were
used for the audit.

TypeScript and unit tests passed. Focused browser runs passed 11 and 10 tests
respectively, with overlap. Run the capture, accessibility and benchmark scripts
against separate before/after development servers using their documented URL
environment variables. The scripts default to ports 5482 and 5481.

## Release boundary

The changes are limited to Home navigation and its existing pages. Remaining
craftsmanship work includes a full settings-control search, richer mobile
navigation evidence, independent accessibility review and sustained large-library
profiling. Integrated release status is tracked by the pull request and
deployment checks for this change.

## Follow-up completion audit

The [Home craftsmanship completion audit](home-craftsmanship-finish.md)
supersedes the provisional scores above and records the subsequent fixes,
paired screenshots, lifecycle checks and remaining boundaries.
