# Homepage Polish & Launch Readiness

## Baseline

The integrated Home opened Overview for both fresh and returning browsers. An empty browser saw a development-status notice, an empty Continue working panel and four quick-start actions. The public Vercel homepage returned HTTP 200 during inspection and showed the same empty dashboard. No account or project data was used in the review.

The existing Library already supported search, filters, folders, favorites, archive, trash, grid/list views, project actions and local thumbnails. Import, Templates, Development, Integrations and Settings remain available through navigation. Project source bodies are loaded separately from the catalog.

[Fresh baseline](evidence/homepage-launch/01-baseline-fresh.png) · [Returning baseline](evidence/homepage-launch/02-baseline-returning.png) · [Hosted baseline](evidence/homepage-launch/14-hosted-baseline.png)

## Design tournament

Three rendered studies are available in [launch-candidates.html](../project-home/launch-candidates.html). The earlier [Library studies](../project-home/design-candidates.html) were also reviewed.

| Direction | Finding |
| --- | --- |
| [Developer-first minimalism](evidence/homepage-launch/study-minimal.png) | Clear and restrained, but omits the distinction between development views. |
| [Project-first dashboard](evidence/homepage-launch/study-dashboard.png) | Excellent for resuming work, with little explanation for a first visitor. |
| [Adaptive homepage](evidence/homepage-launch/study-adaptive.png) | Explains the product on an empty workspace and preserves direct access to projects for returning users. Selected. |

The studies are visual prototypes. The implementation uses the existing theme, project metadata and navigation. Review favored a compact introduction, real Pro Dev screenshot and three short environment descriptions. The promotional introduction disappears when active local projects exist.

## Implemented improvements

- Fresh visitors can create, import or immediately open a working counter example. No registration or AI setup is required.
- Returning visitors see Continue working, favorites, and direct create/import actions. The unloaded development-status notice and duplicate quick-start controls were removed from Overview. Development remains in navigation.
- Project cards retain private local previews, fallback artwork, actions and selection. Opened and edited dates are visible in grid and list layouts.
- Favorites and custom-template empty states explain how to populate them.
- The introduction adapts to mobile and uses the existing light/dark tokens and reduced-motion behavior. The desktop workbench image contains a synthetic example and is only requested at desktop widths.
- No analytics, hosted execution, accounts or new development views were added.

## Visual and workflow dogfood

Captured in an isolated Chromium profile with synthetic projects. The [capture script](../../scripts/capture-homepage-launch.mjs) reproduces the local after screenshots against a running development server. Set `RUNIUM_HOME_URL` if using a port other than 5173.

[Fresh dark](evidence/homepage-launch/03-fresh-dark.png) · [Create project](evidence/homepage-launch/04-create.png) · [Returning dashboard](evidence/homepage-launch/05-returning.png)

[Library grid](evidence/homepage-launch/06-library-grid.png) · [Library list](evidence/homepage-launch/07-library-list.png) · [Templates](evidence/homepage-launch/08-templates.png) · [Import](evidence/homepage-launch/09-import.png)

[Returning light](evidence/homepage-launch/10-returning-light.png) · [Mobile dashboard](evidence/homepage-launch/11-mobile-dashboard.png) · [Mobile fresh](evidence/homepage-launch/12-mobile-fresh.png) · [Mobile navigation](evidence/homepage-launch/13-mobile-navigation.png)

Fresh dogfood created a counter and a Python project, opened Studio, returned to Home, switched grid/list, and visited Templates and Import. Automated tests cover fresh/returning paths at 390 and 1440 pixels in both themes, persistence, project creation, GitHub branch selection and backup restoration. Import cancellation and failure handling remain in the existing import flow.

## Performance

[Measurements](evidence/homepage-launch/performance.json) contain five cold Chromium contexts against the local Vite development server and a search through 100 synthetic Python projects. These are local development measurements, not production network timings. The catalog remains metadata-first, with existing paginated rendering and intersection-based thumbnail loading. The [measurement script](../../scripts/measure-homepage-launch.mjs) reproduces the sample against a development server.

## Regression and release verification

Type checking, the source-size ratchet, 572 unit tests (one skipped), focused Home and project-lifecycle browser tests, automated accessibility checks, and a production build passed locally. The first integrated browser run passed 308 tests with 22 skipped and one failure in a companion test using the old Create a project label. The selector was updated and the companion reconnection replay passed locally. The updated integrated checks and hosted deployment require verification. A successful local build does not establish deployment status.

## Remaining owner acceptance

Review the hosted homepage in light and dark mode on a physical phone and desktop, confirm the production deployment revision, and exercise an authorized private GitHub import and feedback delivery with owner-controlled credentials. The independent visual review and real advertising conversion performance remain unverified. No production credentials or analytics were collected.
