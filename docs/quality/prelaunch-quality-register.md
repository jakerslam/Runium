# Pre-launch quality register

## Decision

**Public launch remains gated.** The 2026-12-30 review found a home navigation accuracy issue and narrow-screen density problems. The corrections were verified in Chromium before integration. Production verification remains required. No advertising or acquisition was initiated.

## References and evidence

- [Pre-launch gap closure register](prelaunch-gap-closure.md) tracks the current incremental campaign and remaining gates.

- [Competitive reference inventory](prelaunch-competitive-references.md) records first-party visual examples, design decisions and limits.
- [Surface audit](prelaunch-surface-audit.md) records provisional surface scores, friction, screenshot links and gate status.
- [Evidence](evidence/prelaunch-audit/) distinguishes production captures from local changes. Production SHA was not established in this pass.
- [Feature freeze](../product/feature-freeze.md) and [visual craftsmanship](../design/visual-craftsmanship.md) govern scope and selection styling.

## Rubric

Scores are reviewer judgments, not measurements of competitor equivalence. An unscored category needs a dedicated review. Surface scores in the audit describe only observed states.

| Category | Target | Current evidence |
| --- | --- | --- |
| Visual quality | 9 | Provisional 7 for reviewed home and workspace surfaces |
| Typography and spacing | 9 | Provisional 7 for home; compact mobile hero locally verified |
| Component consistency | 9 | Unscored across the full application |
| Light and dark themes | 9 | Desktop screenshots in both themes; remaining states unscored |
| Interaction quality | 9 | Browser replay passed for selected workflows; full score unverified |
| Workspace navigation | 9 | Provisional 7 for Pro Dev, Vibe Code and Visual Dev initial states |
| Onboarding | 9 | Provisional 7 for visible welcome and example entry |
| Project management | 9 | Unscored in production with a populated library |
| Core workflow reliability | 9 | Selected local dogfood replay passed; production recovery and isolation still open |
| Mobile experience | 8.5 | Provisional 7 for browser-emulated home and workspace |
| Advertised feature completeness | 9 | Unscored pending live integration and recovery checks |
| Overall cohesion | 9 | Unscored pending independent review of remaining surfaces |

## Improvements and verification

- Home now includes Visual Dev when enabled and describes its larger-screen availability. The action layout uses a compact two-column secondary row on small phones and stacks at 340 px or less. The view grid adapts to available width.
- Pro Dev's layout selector had a duplicated 155 px cap. It now allows more space on desktop while limiting long custom names. Named selector popups now expose their accessible label to assistive technology.
- The independent reviewer inspected the running production home and example workspace, then the local home in both themes at desktop and narrow widths. Final 320 px stacking was checked by automated browser tests and captured locally. Further independent review of that final adjustment remains open.
- TypeScript and the production build passed. The local dogfood campaign, home launch suite and home view checks passed 32 browser tests. The final expanded suite passed 8 tests on both the development server and the built preview, covering home at 320, 390 and 1440 px in both themes and the Pro Dev layout selector's text and keyboard interaction. These tests used disposable browser contexts. The campaign includes edit, preview, save, export, error recovery, workspace stress and simulated AI interactions.
- At the time of review, the changes were local. Deployment status is tracked by the main release and hosting workflows. Production verification remains open until the deployed revision is confirmed.

## Remaining launch blockers

1. Establish the exact release SHA and replay core workflows on the deployed build, including reload and recovery with disposable projects.
2. Inspect populated libraries, menus, settings, profile, feedback, loading and failure states in both themes. Record screenshots and surface scores.
3. Verify authorized sign-in, AI streaming and proposal recovery, Git conflict recovery and publishing with disposable accounts or repositories. Verify account isolation and credential handling. Keep unverified shared inference gated until quotas and expenditure controls are verified.
4. Review physical touch, keyboard and safe-area behavior, plus assistive technology. Browser emulation does not establish physical-device quality.
5. Obtain independent review of the integrated release and owner approval. No aggregate score can override a critical data-loss defect or a deficient core surface.
