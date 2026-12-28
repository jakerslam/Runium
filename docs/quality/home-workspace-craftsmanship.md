# Home Workspace Craftsmanship

## Scope and identity

The baseline was main at `97a3c3149290f194dad1d95e0331eaf6bdd96dfb`. Rendered Vercel and Pages both reported that commit in Settings → Application. Vercel reported 0.18.0 with local changes; Pages reported 0.18.0-build.229. The local candidate was 0.18.0-dev. See [identity evidence](evidence/home-workspace-craftsmanship/build-identities.json). The owner-accessible local candidate was inspected at port 5632; production captures represent the baseline until deployment is verified.

## Autopsy and reconciliation

The previous [Home craftsmanship finish](home-craftsmanship-finish.md) established the existing navigation, project lifecycle and settings structure. The current main already includes those capabilities. The remaining friction was repeated header decoration, administrative controls competing with content, duplicate continuation cards, an overview-first development screen, uneven integration rows and an unnecessarily large feedback form. Preserve the existing local-first storage and authorization paths. Shared tokens remain owned by Cross-View Craftsmanship; agent, MCP and Visual Dev infrastructure are outside this change.

## Focused comparison

The paired rendered captures compare the baseline against the candidate. Neutral selection won over decorative emphasis: pointer selection retains a clear fill and keyboard focus remains visible. Title-only headers made page hierarchy easier to scan. Grouped Library filters reduce toolbar clutter but cost one click for advanced filters; active filters remain visible and removable. Tasks now opens Development directly; Overview remains one tab away. Template cards retain useful metadata and use actual source or an explicit source fallback. Integration rows place descriptions beside names. Feedback exposes optional details progressively while keeping privacy and consent visible. No navigation or dashboard was added.

## Changes and evidence

Overview avoids repeating continuation projects in Favorites. Library groups filters, supports removing active filters, and retains existing organization actions. Import retains its existing hierarchy. Templates show static authored HTML where possible, with the bundled Bootstrap 5.3.3 stylesheet for its matching source; unsupported or compiled sources show a labeled fallback. Preview exposes starter files without creating a project. Integrations groups workspace tools separately and keeps connection actions. Settings retains its information architecture. Trash has a specific empty state. Feedback preserves failed drafts, optional attachments and explicit diagnostics consent.

[Rendered evidence](evidence/home-workspace-craftsmanship/) includes paired light and dark captures at desktop, laptop, tablet and phone sizes, empty and populated states, and dialog/menu captures. The capture script is `scripts/capture-home-workspace-craft.mjs`. The [source inventory](evidence/home-workspace-craftsmanship/template-sources.json) checks project and preview document generation for all 27 presets. This does not establish that every external runtime dependency is available offline.

## Independent review

An independent reviewer inspected rendered candidate layouts at 390, 900 and 1440 pixels in both themes. The first pass found a clipped mobile filter popover, an oversized Development content column, duplicate Overview projects and uneven integration rows. The second pass confirmed the fixes. Native select text can still truncate on narrow phones; the full option is available when opened. The reviewer confirmed Overview deduplication by code inspection.

## Verification

- Automated accessibility: axe WCAG 2/2.1 A and AA tags, 32 page/theme/viewport combinations, zero reported violations. [Results](evidence/home-workspace-craftsmanship/accessibility.json). Automated checks do not replace assistive technology review.
- Lifecycle, navigation, import, organization, backup, coordination and accessibility regression coverage exercised in Playwright. Feedback tests cover failed submission, consent, attachments, focus restoration and cross-view access. External GitHub and feedback requests in those tests are mocked.
- GitHub smoke exposed a preexisting Git initialization failure in the transactional filesystem view. Latest main fixes this by removing obsolete flush calls, keeping the enclosing transaction as the persistence boundary. The integrated fix supersedes our temporary barrier. See the [integrity register](durability-incidents.md). The production preview passed the immediate reload and archive regression.
- TypeScript and `pnpm build` passed locally. The build emitted existing large chunk and dependency annotation warnings.
- [Library benchmark](evidence/home-workspace-craftsmanship/library-benchmark.json): three local browser runs per size and phase. Navigation and search include browser automation overhead. The final run was taken after the local build: median navigation before/after was 884/869 ms (0 projects), 879/874 (1), 881/876 (10), 882/879 (50), and 877/884 (300). Search at 300 projects was 16/16 ms. The earlier [concurrent run](evidence/home-workspace-craftsmanship/library-benchmark-concurrent.json) was substantially noisier during builds and scans. Library rendering is capped at 60 cards for the 300-project fixture. These measurements are directional, not production latency guarantees.

## Production verification

After merge, GitHub Pages served 0.18.0-build.233 at `d1928c262f5b5d0b46008116710c3c7c595c287f`. All eight Home pages rendered at 1440 and 390 pixels in light and dark (32 captures, zero navigation errors). The Library selected state had zero border width, no outline and no shadow. See [render audit](evidence/home-workspace-craftsmanship/production-pages-render-audit.json), [build identities](evidence/home-workspace-craftsmanship/production-build-identities.json), and the `production-pages-*.jpg` captures.

Vercel production still served 0.18.0 at `97a3c3149290f194dad1d95e0331eaf6bdd96dfb` with local changes. Its deployment reported a rate limit and a 24 hour retry window. The new production rendering could not be verified there. The PR preview deployment succeeded, but is not evidence of a production deployment. The earlier identity audit covers the local candidate and baseline; keyboard focus remains preserved.

## Remaining limits

Static thumbnails do not execute scripts or fetch arbitrary external styles. Compiled frameworks use source previews. Manual screen reader testing and exhaustive external dependency execution remain outside the automated checks. Feedback delivery was tested against a mock rather than sending real reports. Further visual changes should be driven by observed daily use.

## Subjective scorecard

Scores are judgments from paired captures, not automated measurements. Vectors follow restraint, consistency, spacing, typography, interaction, accessibility, responsiveness; weights are 20/20/15/15/15/10/5 percent. The 9.3 target is not yet met.

| Surface | Before vector | After vector | Weighted before → after | Observation |
|---|---|---|---:|---|
| Overview | 7/8/8/8/7/9/8 | 9/9/9/9/9/9/9 | 7.75 → 9.00 | Continuation takes precedence; favorites no longer repeat it. |
| Library | 7/8/7/8/7/9/8 | 9/9/9/9/9/9/9 | 7.60 → 9.00 | Grouped filters and removable chips; one extra click for advanced controls. |
| Development | 7/8/7/7/7/8/7 | 9/9/9/9/9/9/8 | 7.30 → 8.95 | Tasks lead; mobile controls wrap. Native select labels may truncate. |
| Import | 8/8/8/8/8/9/8 | 9/9/9/9/8/9/9 | 8.10 → 8.85 | Lighter heading preserves existing import choices. |
| Templates | 7/8/8/8/7/8/8 | 9/9/9/9/9/9/8 | 7.65 → 8.95 | Static source previews and explicit fallbacks; compiled previews remain limited. |
| Integrations | 7/8/7/8/8/9/7 | 9/9/9/9/9/9/9 | 7.70 → 9.00 | Descriptions sit with names; narrow layouts stack. |
| Settings | 8/9/8/9/9/9/9 | 9/9/9/9/9/9/9 | 8.65 → 9.00 | Retains mature sections and search with a lighter heading. |
| Trash | 8/8/8/8/8/9/8 | 9/9/9/9/9/9/9 | 8.10 → 9.00 | Specific empty state; restore and permanent removal remain contextual. |
| Feedback | 7/8/7/8/7/8/8 | 9/9/9/9/9/9/9 | 7.50 → 9.00 | Progressive disclosure keeps consent and failure recovery available. |

## Home visual refinement

Baseline: integrated main `cf55181`. The existing navigation, live thumbnails,
search, project actions and settings search were retained. The brief described
the owner's Replit references; no screenshot files accompanied this attachment.

The rendered comparison used identical populated fixtures at 1440, 1024 and
390 pixels in both themes. [Before and after captures](evidence/home-visual-refinement/)
cover Overview, Library, Development, Import, Templates, Integrations, Settings
and Trash. Reproduce with `node scripts/capture-home-visual-refinement.mjs after`
against the development server on port 53724.

Selected: a 24px medium page title, 18px medium section headings, 14px card
titles, quieter metadata and navigation, flat settings rows, neutral artwork
surfaces and compact two-column import actions on wider screens. Mobile keeps
one import column. Live previews and saved images retain priority; fallback
icons distinguish evidenced technologies. Existing integration rows and
project management controls remain available.

The comparison favors restrained typography and flat settings over additional
containers. Independent visual review and a feedback dialog capture remain
outstanding. No account features or new pages were added.

Verification: production build passed; six Home lifecycle and navigation
browser checks passed. At baseline GitHub Pages deployed `cf55181`; Vercel
reported a build rate limit. The capture fixture uses styled local projects.
Independent visual review remains outstanding.
