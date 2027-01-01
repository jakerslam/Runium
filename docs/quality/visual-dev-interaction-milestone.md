# Visual Dev interaction milestone

## Scope and reference

This increment adds authored HTML layer placement and extraction of static native JSX into a named component. It does not establish Figma parity.

The comparison uses Figma's official [layer placement guide](https://help.figma.com/hc/en-us/articles/30954388121495-FD4B-Add-your-layers-to-a-frame), [layer ordering guide](https://help.figma.com/hc/en-us/articles/360039956914-Adjust-alignment-rotation-position-and-dimensions), [auto layout fundamentals](https://help.figma.com/hc/en-us/articles/31351261703063-FD4B-Auto-layout-fundamentals), and [instance guide](https://help.figma.com/hc/en-us/articles/360039150733-Apply-changes-to-instances). These are documentation reviews. No hands-on Figma session or timed professional comparison was available.

| Workflow | Reference behavior | Runium behavior and limits |
| --- | --- | --- |
| Place a layer | Drag a layer into or out of a frame in Layers. | Drag an authored HTML layer to the top, middle or bottom of another row for before, inside or after. The inspector also offers a keyboard-operable container picker. Only explicit HTML containers in the same document are supported. |
| Preserve layout | Auto layout controls parent and child arrangement. | Placement preserves the authored fragment and leaves CSS layout intact. Parent-dependent selectors and layout can change; confirmation warns about this. No absolute positioning is introduced. |
| Create component | Components can be reused as instances and support overrides. | Select static native JSX, open Create component, name it and confirm. A named export is added to the same module and the selection becomes an instance. Dynamic content, custom-component children, special route modules and server-only exports are rejected. Props, slots, variants and cross-file insertion remain unsupported. |
| Recovery | Undo changes in the editor. | Both operations use the existing revision-checked transaction, await persistence and support undo and redo. Failed saves do not enter history. |

## Evidence

The browser test [visual-dev-reparent](../../e2e/visual-dev-reparent.spec.ts) exercises the rendered inspector, confirmation, preview, Pro Dev round trip and undo for an HTML move. It also extracts a React heading and verifies the counter still works before undo. The HTML sequence uses five actions from selecting the heading through confirmation. A Figma interaction count was not measured.

Screenshots from the same 1440 × 900 browser session show the counter before and after the move. They illustrate the authored application's changed layout, not a comparison with Figma.

![Before moving the heading](evidence/visual-dev-interactions/before.png)

![After moving the heading](evidence/visual-dev-interactions/after.png)

Focused tests cover source preservation, stale revisions, cycles, form controls, unsafe JSX, failed persistence, undo and redo. An independent code review identified form ownership, expensive line lookup, JSX child cloning and restricted module exports. The implementation now rejects unsafe cases and indexes line numbers once per mapping.

## Remaining gaps

General cross-file reparenting, multi-layer placement, direct canvas drop targeting, JSX reparenting, component props and variants, component insertion across files, full CSS cascade provenance, vector path editing and professional user evaluation remain open. Full-workspace frame timing and memory have not been measured. Production verification requires the merged deployment identity and a replay against that deployment.
