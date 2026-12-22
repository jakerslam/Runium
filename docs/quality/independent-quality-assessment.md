# Independent quality assessment

The latest campaign review is in [campaign-quality-assessment.md](campaign-quality-assessment.md). Earlier observations below describe their original checkpoints.

**Review date:** 2026-12-21
**Scope:** Rendered Runium workflows on the final-closure branch, with screenshots at desktop and narrow widths, browser interactions, and recorded test evidence. The reviewer assessed the app itself rather than scoring from implementation notes alone.

## Scorecard

The campaign's scores are acceptance targets, not a declaration that Runium is already at that level. Scores below reflect the independent review and keep the missing evidence visible.

| Dimension | Independent score | Confidence | Evidence and boundary |
| --- | ---: | --- | --- |
| CodePen browser-native functional parity | 7/10 | Medium-low | Editing, processors, dependencies, preview, recovery and export have local workflow evidence. CodePen-hosted accounts, collaboration, CDN assets and owned deployment are not equivalent; no authenticated CodePen task comparison was available. |
| Simple Dev workflow quality | 8/10 | High | The fast HTML/CSS/JavaScript and preview loop is direct and legible on desktop and at 390px. The preview/edit area is compact on mobile and physical touch resizing was not exercised. |
| Advanced Dev interaction quality | 7/10 desktop, 5/10 mobile | Medium-high | The shared activity sidebar, workbench tools, editor groups, preview and keyboard navigation are present. Narrow mobile workbench tradeoffs, physical touch resizing, and popout recovery lower the mobile rating. The final mobile Dockview sizing fix was added and its browser test passes after the review snapshot. |
| Vibe Code workflow quality | 7/10 | Medium | Chat, context, preview, source and change review form a distinct workflow. The Model selector is a native dropdown and provider-unavailable behavior is tested. Live provider streaming and actual model responses remain unverified because no authorized server key is configured. |
| Terminal appearance and integration | 6.5/10 at the independently reviewed 400px width | Medium | The review found command text wrapping in the shared sidebar. The final branch now expands that group to 520px while Terminal is active; the updated rendered screenshot and browser test pass, but the reviewer has not rescored that newer width. |
| Window management | 7/10 | Medium | Nested splits, tab reorder, drop preview, maximize/restore and persistence have browser coverage. Keyboard sash sizing, physical touch resizing, floating popouts, and long sessions with crowded layouts remain open. |
| Control consistency | 8/10 | Medium | The rendered control audit found named actions at desktop and mobile widths; the Vibe model control uses a standard select and Project Options opens leftward. Exhaustive hover, disabled/loading, submenu and assistive-technology states remain incomplete. |
| View differentiation | 8/10 | Medium-high | Simple, Advanced and Vibe use distinct layouts and task conventions, with shared project and preview state. The remaining distinction is workflow-specific, not a claim of parity with their commercial references. |
| Cross-view continuity | 8/10 | Medium | An edit and running preview survive transitions across Simple Dev, Advanced Dev and Vibe Code. Longer sessions and additional project types still need coverage. |
| Reliability | 7/10 | Medium | The final development-browser run passed 92 tests with one credential-gated GitHub integration skipped; the unit suite and typecheck passed. Live-provider and live-Vercel behavior were not verified at this review checkpoint. |
| Performance | 7/10 | Medium | The final development sample showed a 32ms 2,000-line clipboard paste to visible result and 26.4ms to next paint, with heap reported steady at 97.4MB. The local production-preview sample and large deferred WASM/compiler assets are documented separately. |
| Accessibility | 7/10 | Medium | Targeted axe checks report no automated WCAG 2 A/AA violations on tested primary surfaces; controls are named and keyboard paths are exercised. No screen-reader or physical-device assessment was completed. |

## Latest independent observations

- Desktop and narrow Simple Dev remain readable, with the same project and preview carried across workspace modes.
- Advanced Dev's activity navigation has consistent targets and shared-panel behavior. The narrow view now fills its Dockview grid after a mobile sizing correction; this was verified in the final browser run but was not part of the reviewer's earlier visual score.
- Vibe Code's native Model dropdown is visible beside the provider state, while real generation remains gated on server configuration.
- Terminal's final active width is 520px on desktop, and switching to another activity restores the previous sidebar width. The production preview remains visible but is narrower while Terminal is selected.
- After the independent review, the merged SHA was served by the live alias and 54 supported browser checks passed. The independent reviewer did not rescore the deployed app.

## Acceptance gaps

The current evidence does not meet the campaign's 9/10 workflow, terminal, workbench, differentiation, continuity, control or reliability targets. Performance and accessibility remain below their 8/10 targets. Close these only with additional evidence: independent review of the deployed app, live-provider testing with an authorized credential, actual CodePen workflow comparison, device/touch and screen-reader review, and independent re-review of the updated terminal width.

See the [remaining closure queue](remaining-closure-queue.md) and [production verification report](production-verification.md) for owners and current status.
