# Runium product identity assessment

See the [latest campaign review](quality/campaign-candidate-review.md) for the current candidate and verification boundaries.

**Reviewed:** 2026-12-21 against the integrated final-closure worktree, rendered screenshots under `docs/design/evidence`, and the current `e2e/product-identity.spec.ts` workflow. Release commit and production SHA are recorded in the production verification report.

## Assessment

Runium's three modes have meaningful layout and interaction differences, not just different names and accent colors. Simple Dev keeps the three frontend languages and preview in a compact playground; Advanced Dev exposes a project workbench and docked tools; Vibe Code centers conversation, context, preview, source, and change review. The same project and preview state pass between views in the regression scenario.

The final pass removes the redundant explanatory identity row from Simple Dev and Vibe Code. Advanced Dev keeps direct Open file and Command Palette actions in its workbench header. Vibe Code now shows a labeled native model dropdown beside context and send controls. Project Options opens to the left of its trigger and remains inside narrow viewports. These choices make workflow and control placement carry more of the product identity than persistent explanatory copy.

This assessment is based on the Runium implementation and browser evidence. The CodePen comparison uses current public docs, not task-time interaction in an authenticated CodePen account; CodePen account/PRO workflows are therefore not scored as hands-on tested. See the [authoritative parity matrix](parity/codepen-2.md).

## Scores

The campaign sets 9/10 as a target, not a preset result. Scores below reflect the present evidence and are intentionally below target where workflows or production verification remain open.

| Dimension | Score | Confidence | Evidence and remaining gap |
| --- | ---: | --- | --- |
| Simple Dev workflow quality | 8/10 | High | HTML, CSS, and JavaScript editors remain adjacent to live preview; the persistent identity explanation is gone. Narrow viewport space and physical touch resizing remain constrained. |
| Advanced Dev interaction quality | 7/10 | Medium-high | Activity rail, shared left panel, editor groups, preview, Quick Open, Command Palette, Git, diagnostics, and terminal are distinct. Keyboard sash resizing, touch-device resizing, and popout recovery remain open. The 390px Dockview layout now fills the viewport after its mobile grid width is recalculated. |
| Vibe Code workflow quality | 7/10 | Medium | Chat, context, preview, Source, and Changes form a separate workflow; the native Model dropdown is discoverable and selectable. No live provider credential was available, so streaming and actual model responses were not verified. |
| View differentiation | 8/10 | Medium-high | The three modes use different layouts and task conventions. Project selection and shared run/save/publish controls remain consistent across views. |
| Cross-view continuity | 9/10 | High for the tested path | `e2e/product-identity.spec.ts` edits a project in Simple Dev, uses the live preview, visits Advanced Dev and Vibe Source, and verifies the same app and runtime state. Other project types and longer sessions still need coverage. |
| CodePen browser-native functional parity | 7/10 | Medium-low | Core edit/build/preview/export workflows are present locally. CodePen's broader Blocks/compiler configuration, hosted collaboration, asset CDN, and owned deployment service are not equivalent. See the capability-specific matrix for limits. |
| Production verification | 8/10 | High for covered paths | The merged release passed 54 live browser checks on the public alias. Live AI generation and physical device review remain open. See the production report. |

## View-by-view findings

### Simple Dev — frontend playground

**What makes it distinct.** `CodeStudioPlayground` keeps HTML, CSS, and JavaScript editors with the preview. The user can reach the source/preview loop without opening the Advanced Dev panel catalog. The redundant explanatory identity row is removed; processor configuration and external resources remain in playground/project settings. Controls still act on the shared project model.

**Observed regression coverage.** The initial product identity test checks all three editors/preview, edits the same project, uses the preview's counter, switches to Advanced Dev and Vibe Code, and confirms the source plus rendered state. At 390px it checks there is no document overflow and captures the view. These checks support a real workflow distinction.

**Polish result.** The persistent explanatory sentence and “Edit ↔ preview” tag are removed. The mode toggle retains its accessible name. The 390px product identity replay confirms the page does not overflow and keeps the preview visible. Processor and dependency controls remain in Settings and Project Options.

### Advanced Dev — professional workbench

**What makes it distinct.** The view uses a far-left Activity Bar and one shared adjacent sidebar group, then places editor groups and dockable preview/tool panels in the workbench. Quick Open and the Command Palette have direct actions in addition to keyboard entry. Project-wide search, Git, Problems/Output, and Terminal remain available in this view without filling Simple Dev or Vibe Code with tool panels.

**Observed regression coverage.** `e2e/shared-sidebar-navigation.spec.ts` checks the nine sidebar destinations, active state, keyboard navigation, resize and persistence. `e2e/product-identity.spec.ts` verifies Quick Open/Command Palette Escape dismissal and focus return, the project selection, source, and preview continuity. `e2e/mobile-workbench.spec.ts` and screenshots cover the mobile pane selector.

**Quality boundary.** This is a Runium workbench that borrows conventional IDE interactions, not VS Code compatibility. Tab transfer/reordering, nested edge previews, multiple groups, keyboard menu splitting, maximize/restore, and layout persistence have browser evidence. Keyboard sash resizing, physical touch resizing, and float/popout recovery remain open. The mobile pane selector now resizes the Dockview grid to the available width.

### Vibe Code — conversational development

**What makes it distinct.** The default surface is a conversation and prompt composer, not the Advanced Dev panel layout. Context selection sits with the prompt; Preview, Source, and Changes are explicit surfaces; proposed edits can be reviewed before application, and accepted proposals save a recovery checkpoint. This gives the mode interaction conventions specific to AI-assisted development rather than a chat sidebar attached to the full IDE.

**Observed regression coverage.** The product identity E2E verifies the workspace identity, message composer, shared project and preview, mobile layout, and source continuity. Other dogfood tests exercise deterministic streaming, proposal review, stale-change rejection, and recovery.

**Quality boundary.** Provider settings and server-only API secret handling exist, but no live provider was exercised because no authorized server credential was configured. Deterministic fixtures cover streaming UI, cancellation/error states, proposal review, stale-change rejection, and recovery. Manual IDE tools remain one switch away in Advanced Dev.

## Shared project foundation

The rendered cross-view replay keeps the same project, source edit, and incremented preview state when switching among Simple Dev, Advanced Dev, and Vibe Code. Project history, dependencies, asset handling, and recovery have separate coverage. This does not verify every project field under long sessions or rule out all cross-project state leaks.

The category icon and accent treatments in `docs/design/icon-registry.md` are supporting cues. The stronger identity comes from the different default surfaces, action placement, and review conventions described above.

## Competitive workflow evidence

The current CodePen public documentation describes a hosted editor with Files, Blocks, managed packages, saved Versions, detached Live Preview, deployable hosted URLs, PRO asset hosting, embeds, privacy, collaboration, and AI. These descriptions provide a reference checklist but do not make Runium workflows competitive merely because both products have a similarly named control.

The Runium evidence is rendered browser coverage and screenshot artifacts at `docs/design/evidence/product-identity-*.png`, plus the test flow in `e2e/product-identity.spec.ts`. I could not run an equivalent save, dependency, deployment, or collaboration task in CodePen during this pass because no authenticated CodePen edit session was available. The comparative score is therefore based on documented capabilities and Runium's actual local workflow, not a controlled timing or hands-on product comparison.

## Closure queue

1. Verify keyboard-accessible and physical-touch resize alternatives on real devices; browser pointer resizing is covered, but screen-reader sash control is not.
2. Re-run the Vibe provider stream, context, cancellation, retry, usage, stale-proposal, acceptance, and recovery workflow when an authorized server key is configured.
3. Extend cross-view project-isolation assertions to unsaved settings, dependencies, asset edits, and longer sessions.
4. Extend live verification to authorized AI generation when a server key is configured. The merged release passed 54 supported checks on the public alias.

## Reference material

- [CodePen 2.0 features](https://codepen.io/features)
- [CodePen Blocks](https://blog.codepen.io/docs/pens/blocks/)
- [CodePen Versions](https://blog.codepen.io/docs/pens/versions/)
- [CodePen Preview and Live Preview](https://blog.codepen.io/docs/live-view/)
- [CodePen Privacy and Collaboration](https://blog.codepen.io/docs/pens/privacy-sharing/)
- [VS Code user interface](https://code.visualstudio.com/docs/getstarted/userinterface)
- Existing implementation notes: [design identity guide](design/product-identities.md), [control inventory](design/control-inventory.md), [interaction audit](quality/interaction-audit.md), and [developer experience assessment](quality/developer-experience.md).
