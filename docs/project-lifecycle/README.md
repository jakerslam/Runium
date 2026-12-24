# Home and Library dogfood

## Three replay cycles

**Cycle 1, baseline autopsy.** Used fresh browser storage plus a separate ten-project synthetic profile. Captured Home for a new user, returning Home, empty and populated Library, grid and list, action menu, Templates, Import, Trash, Settings, and mobile navigation. Screenshots are under [baseline evidence](evidence/baseline/). An interaction review found the Home had no focal creation panel, empty states repeated the same prompt, and the Library presented filters with equal visual weight. Large collections rendered every card at once. Folder, search, favorite, and view state were spread across the page.

**Cycle 2, polish and fortification.** Added a compact local-first Home start panel, immediate create/import/template actions, a single recent-work section and favorites only when they exist. Library cards now have a one-step favorite action, grouped action menus, clear result counts, and incremental display after 60 projects. A focused test covers concurrent metadata edits. Same-field conflicts show an actionable refresh message. Workspace backups now preserve favorite, folder, tag, description, archive, trash, and allowed thumbnail metadata while importing projects with new IDs. Source ZIP and backup are described and exercised as separate formats.

**Cycle 3, independent replay.** Repeat the documented UI flows with the captured evidence harness in clean browser contexts. Run the independent Home and Library tests, portability round trip, Trash regression and size benchmark. Desktop, narrow-screen, list and grid layouts use different fresh contexts. The full replay remains pending if the host cannot start another browser process. This distinction is kept explicit in the release report.

## Friction register

| ID | Objective and reproduction | Expected | Observed at baseline | Priority and resolution | Verification |
| --- | --- | --- | --- | --- | --- |
| HOME-01 | New user opens Home | Understand local browser workflow and create quickly | Sparse title, three equal actions and repeated empty text | P1, clear local-first start panel and primary action | first-use regression and baseline/final screenshots |
| HOME-02 | Resume a project | Return to recent work without scanning the full library | Generic grid for three recent projects, no section hierarchy | P2, named Continue working and optional Favorites section | first-use and existing Home tests |
| LIB-01 | Favorite a card | Common action takes one control activation | Favorite was buried in a long menu | P2, direct accessible favorite toggle | backup round trip and Home Library suite |
| LIB-02 | Project menu scan | Find actions by purpose | Long flat list | P2, Project, Organize, Export and assets, Lifecycle headings | existing action menu keyboard coverage |
| LIB-03 | Browse a large library | Keep the first screen responsive | Every matching project rendered | P1, initially render 60 with Show more, keep filtering across the full result set | 60-card assertion and benchmark |
| DATA-01 | Edit different metadata in two tabs | Preserve independent changes and detect actual conflicts | Last writer could replace stale library metadata | P1, merge independent metadata fields and reject same-field edits | focused reconciliation regression |
| DATA-02 | Restore a workspace backup | Keep library organization on a fresh profile | Source and workspace settings exported, metadata omitted | P1, optional validated metadata travels with backup copies | fresh-profile backup test |
| NAV-01 | Navigate between library sections | Maintain predictable selection | Selection could remain hidden after filters changed | P2, clear bulk selection when view filters change | browser replay |

The application keeps the existing root Studio route for saved links and embeds. Home is available through Studio navigation and `#/home/overview`. This preserves existing links but leaves the first direct root visit opening Studio.

## Measures and replay tools

The Playwright evidence script creates ten projects through the rendered controls in disposable browser contexts. The benchmark imports synthetic workspace backups through the visible file picker and confirmation dialog. It covers 0, 1, 5, 20, 50, 100, 250, 500 and 1,000 projects, reporting median and p95 for Home, Library, search, sorting, technology filter, layout changes, folder filtering, menus, and scrolling.


node scripts/project-lifecycle-evidence.mjs
HOME_URL=http://127.0.0.1:5271 EVIDENCE_PHASE=final node scripts/project-lifecycle-evidence.mjs
HOME_URL=http://127.0.0.1:5271 node scripts/project-lifecycle-benchmark.mjs

The CI replay stores baseline and final screenshots as a single downloadable artifact alongside the benchmark data. Timing includes Playwright overhead. Browser heap and storage are available as Chromium estimates and are reported as such. The tests cover 320, 390 and desktop layouts. Wider responsive coverage and physical touch input remain outstanding.

## Scope and remaining limits

The project Home remains local-first. No account, sync, cloud storage or third-party preview execution was added. The current project cards use safe metadata and generic icons. Live preview thumbnails, 1,000-project performance percentiles on a normally provisioned runner, cross-browser storage eviction, simulated quota recovery, physical mobile, and actual remote Git import interruption remain open. The benchmark and exact metrics should be run in CI. The evidence harness exercises static controls and doesn't claim human study timing.
