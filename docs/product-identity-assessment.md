# Runium product identity assessment

**Reviewed:** 2026-12-21 against source checkpoint `2bf3cc2`, the rendered screenshots under `docs/design/evidence`, and the current `e2e/product-identity.spec.ts` workflow.

## Assessment

Runium's three modes have meaningful layout and interaction differences, not just different names and accent colors. Simple Dev keeps the three frontend languages and preview in a compact playground; Advanced Dev exposes a project workbench and docked tools; Vibe Code centers conversation, context, preview, source, and change review. The same project and preview state pass between views in the regression scenario.

The first identity pass still adds explanatory UI to the working surface. Simple Dev's persistent identity row contains an icon, a heading, a full instructional sentence, and a tag above the editors. It consumes vertical space to repeat actions already represented by the current view, editor labels, and Run/Preview controls. That is the clearest polish issue from this review. Advanced Dev's identity row contains direct file-open and command-palette actions, so it has a clearer workflow benefit. The Vibe row reinforces a meaningful review-before-apply boundary, but should not substitute for visible agent state or proposal progress.

This assessment is based on the Runium implementation and browser evidence. The CodePen comparison uses current public docs, not task-time interaction in an authenticated CodePen account; CodePen account/PRO workflows are therefore not scored as hands-on tested. See the [authoritative parity matrix](parity/codepen-2.md).

## Scores

The campaign sets 9/10 as a target, not a preset result. Scores below reflect the present evidence and are intentionally below target where workflows or production verification remain open.

| Dimension | Score | Confidence | Evidence and remaining gap |
| --- | ---: | --- | --- |
| Simple Dev workflow quality | 7.5/10 | Medium | Three source editors and live preview are present in the same workspace; processor and resource settings remain secondary. The identity row is redundant and the narrow-screen editor/preview space and touch resizing need work. |
| Advanced Dev interaction quality | 7.5/10 | Medium | Activity rail and shared adjacent sidebar, editor groups, preview, Quick Open, Command Palette, Git, diagnostics, and terminal create a distinct workbench flow. Terminal/session quality and nested docking/keyboard stress evidence are not yet consolidated. |
| Vibe Code workflow quality | 7/10 | Medium-low | Conversation, project context, preview, Source, and Changes are separate surfaces, with checkpointed proposal acceptance. Live provider streaming is gated on authorized server credentials, so the defining AI loop has deterministic fixture evidence but not current live-provider verification. |
| View differentiation | 8/10 | Medium | The default task flow, panel arrangement, and contextual actions differ. The shared identity strip and global toolbar remain similar across all modes, and the Simple Dev strip uses space for explanation. |
| Cross-view continuity | 9/10 | High for the tested path | `e2e/product-identity.spec.ts` edits a project in Simple Dev, uses the live preview, visits Advanced Dev and Vibe Source, and verifies the same app and runtime state. Other project types and longer sessions still need coverage. |
| CodePen browser-native functional parity | 7/10 | Medium-low | Core edit/build/preview/export workflows are present locally. CodePen's broader Blocks/compiler configuration, hosted collaboration, asset CDN, and owned deployment service are not equivalent. See the capability-specific matrix for limits. |
| Production verification | 2/10 | High | Main release/CI passed, but Vercel rejected the current production deployment for the daily rate limit. The production alias still serves an older bundle, so this checkpoint has no rendered production verification. |

## View-by-view findings

### Simple Dev — frontend playground

**What makes it distinct.** `CodeStudioPlayground` keeps HTML, CSS, and JavaScript editors and the preview together. The mode-specific text says which source types and result to expect; the preview and edit loop is available without opening the Advanced Dev panel catalog. Processor configuration and external resources are accessible through playground/project settings. The controls remain directly connected to the shared project model.

**Observed regression coverage.** The initial product identity test checks all three editors/preview, edits the same project, uses the preview's counter, switches to Advanced Dev and Vibe Code, and confirms the source plus rendered state. At 390px it checks there is no document overflow and captures the view. These checks support a real workflow distinction.

**Polish decision.** Remove the persistent explanatory sentence and small “Edit ↔ preview” tag from the normal editing surface, or collapse them into a one-line mode label. Keep the accessible mode name and the editor/preview controls. Put longer guidance in a first-run hint or help action that can be dismissed. This preserves orientation while returning height to the source and preview, especially on small viewports. Recheck processor and dependency discovery after reducing the row; users should not need instructional copy to find controls.

### Advanced Dev — professional workbench

**What makes it distinct.** The view uses a far-left Activity Bar and one shared adjacent sidebar group, then places editor groups and dockable preview/tool panels in the workbench. Quick Open and the Command Palette have direct actions in addition to keyboard entry. Project-wide search, Git, Problems/Output, and Terminal remain available in this view without filling Simple Dev or Vibe Code with tool panels.

**Observed regression coverage.** `e2e/shared-sidebar-navigation.spec.ts` checks the nine sidebar destinations, active state, keyboard navigation, resize and persistence. `e2e/product-identity.spec.ts` verifies Quick Open/Command Palette Escape dismissal and focus return, the project selection, source, and preview continuity. `e2e/mobile-workbench.spec.ts` and screenshots cover the mobile pane selector.

**Quality boundary.** This is a Runium workbench that borrows conventional IDE interactions, not VS Code compatibility. Before a 9/10 rating, complete the terminal review and window-management campaign: tab transfer/reordering, nested edge previews, crowded tabs, multiple editor groups, keyboard-accessible docking and touch resizing. Verify stable layout and focus after project/view switches. Avoid adding marketplace-like or language-server claims that the implementation does not support.

### Vibe Code — conversational development

**What makes it distinct.** The default surface is a conversation and prompt composer, not the Advanced Dev panel layout. Context selection sits with the prompt; Preview, Source, and Changes are explicit surfaces; proposed edits can be reviewed before application, and accepted proposals save a recovery checkpoint. This gives the mode interaction conventions specific to AI-assisted development rather than a chat sidebar attached to the full IDE.

**Observed regression coverage.** The product identity E2E verifies the workspace identity, message composer, shared project and preview, mobile layout, and source continuity. Other dogfood tests exercise deterministic streaming, proposal review, stale-change rejection, and recovery.

**Quality boundary.** Provider settings and API secret handling exist, but no live provider was exercised without an authorized server credential. Agent activity states, stream interruption, retry, and proposal recovery need to be observed against an actual provider before claiming a complete AI pairing workflow. Keep manual IDE tools one switch away in Advanced Dev instead of duplicating them in this default surface.

## Shared project foundation

The tested project handoff is coherent: selecting another development view does not create another project; the source edit and embedded preview remain visible; the preview's incremented counter remains `1` after switching to Advanced Dev and Vibe Code. The tested path provides evidence for shared source, project identity, and running application state. The underlying shared workspace model includes files, project packages, assets, settings, and snapshots, but this one E2E does not by itself verify every project field or project isolation under long sessions. Add cross-view assertions for project-switch isolation, unsaved changes, changed dependencies/assets/settings, and history restoration before making a blanket “all state” claim.

The category icon and accent treatments in `docs/design/icon-registry.md` are supporting cues. The stronger identity comes from the different default surfaces, action placement, and review conventions described above.

## Competitive workflow evidence

The current CodePen public documentation describes a hosted editor with Files, Blocks, managed packages, saved Versions, detached Live Preview, deployable hosted URLs, PRO asset hosting, embeds, privacy, collaboration, and AI. These descriptions provide a reference checklist but do not make Runium workflows competitive merely because both products have a similarly named control.

The Runium evidence is rendered browser coverage and screenshot artifacts at `docs/design/evidence/product-identity-*.png`, plus the test flow in `e2e/product-identity.spec.ts`. I could not run an equivalent save, dependency, deployment, or collaboration task in CodePen during this pass because no authenticated CodePen edit session was available. The comparative score is therefore based on documented capabilities and Runium's actual local workflow, not a controlled timing or hands-on product comparison.

## Closure queue

1. Reduce Simple Dev identity copy to a compact label or dismissible guidance and measure the recovered editor/preview space at 390px and desktop.
2. Complete touch and keyboard resizing checks for Simple Dev; provide a discoverable accessible alternative where dragging is not usable.
3. Finish the Advanced Dev terminal and nested Dockview interaction reviews, including realistic use, stress, persistence, and intermediate drop-target screenshots.
4. Execute a live Vibe Code provider workflow only when an authorized server credential is configured; capture stream, context, cancel/retry, usage, stale proposal, acceptance, and recovery evidence without exposing secrets.
5. Extend cross-view regression to multiple projects and shared unsaved settings, dependencies, and asset changes; verify no state leaks between projects.
6. Re-run the critical product flows in production after Vercel serves the current release. The current Vercel free daily deployment limit blocks that production gate.

## Reference material

- [CodePen 2.0 features](https://codepen.io/features)
- [CodePen Blocks](https://blog.codepen.io/docs/pens/blocks/)
- [CodePen Versions](https://blog.codepen.io/docs/pens/versions/)
- [CodePen Preview and Live Preview](https://blog.codepen.io/docs/live-view/)
- [CodePen Privacy and Collaboration](https://blog.codepen.io/docs/pens/privacy-sharing/)
- [VS Code user interface](https://code.visualstudio.com/docs/getstarted/userinterface)
- Existing implementation notes: [design identity guide](design/product-identities.md), [control inventory](design/control-inventory.md), [interaction audit](quality/interaction-audit.md), and [developer experience assessment](quality/developer-experience.md).
