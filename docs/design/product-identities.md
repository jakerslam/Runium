# Runium development view identities

Runium presents three recognizable development workflows over one active project model. The view switch is the transition point; file contents, project identity, and isolated preview state remain shared.

## Simple Dev — frontend playground

Simple Dev keeps the HTML, CSS, and JavaScript editors beside a live preview. Its toolbar stays focused on layout, lightweight file navigation, formatting and processor settings, and preview control. The view identity names this quick edit-and-preview loop and uses a calm teal accent. Project-wide IDE tools remain in the Pro Dev workbench.

This follows the CodePen editor's core interaction model: multiple source editors, layout choices, and a preview that updates with edits. CodePen also supports editor-only and preview-only arrangements, but the default editing loop keeps both visible. Runium keeps its own navigation and styling. See [CodePen view preferences](https://blog.codepen.io/docs/view-preferences/) and [preview behavior](https://blog.codepen.io/docs/live-view/).

## Pro Dev — professional workbench

Pro Dev keeps Dockview's left activity bar and shared sidebar, editor groups, preview, and supporting panels. The identity row offers direct access to Quick Open and the Command Palette, two useful IDE navigation paths that are otherwise available by keyboard. The workbench retains a blue active accent and conventional file, search, Git, diagnostics, and terminal destinations.

This follows VS Code's explorer/editor arrangement, activity-bar view switching, side-by-side editor groups, and command palette. See [VS Code's user interface guide](https://code.visualstudio.com/docs/editing/getting-started/userinterface) and [core editor features](https://code.visualstudio.com/docs/editing/getting-started/overview).

## Vibe Code — AI pairing workspace

Vibe Code uses a separate conversation-and-development layout with project context, Preview, Source, and Changes surfaces. Its violet identity accent distinguishes the prompt/review workflow; the view reminder calls out that proposals require review before application. Accepted changes still go through the shared project update and recovery snapshot flow.

## Shared foundation

The project picker, save status, save, publish, and share actions remain in shared project chrome. A view switch changes the workspace arrangement and available contextual actions, not the selected project or the files that its other views edit. The three accents are deliberately restrained and remain subordinate to accessible pressed and focus states.

## Control placement

| Control family | Simple Dev | Pro Dev | Vibe Code |
| --- | --- | --- | --- |
| Project picker, save, publish, share, run status | Essential shared chrome | Essential shared chrome | Essential shared chrome |
| Current source and live preview | Essential, side by side by default | Essential, dockable in the workbench | Essential, preview is the default work surface |
| File navigation | Lightweight file tabs and file chooser | Explorer and the shared activity sidebar | Context attachment plus Source when manual editing is needed |
| Settings and processor/dependency tools | Secondary, grouped in Settings and project controls | Project tools, Packages and workspace panels | Provider/model and context controls stay by the composer |
| Search, Git, diagnostics, terminal, layouts and docking | Available in Pro Dev when needed | Primary IDE toolset | Kept out of the conversation default; Source and Changes are available on demand |
| Quick Open and Command Palette | Available after switching to Pro Dev | Prominent identity-row shortcuts and keyboard access | Deeper manual navigation remains one view switch away |
| Change proposals and recovery | Not part of the quick playground loop | Manual editing and diagnostics | Central workflow: inspect Changes before accepting; checkpoints guard applied proposals |

This placement keeps core source/preview iteration immediate in Simple Dev, project-wide tools discoverable in Pro Dev, and conversation plus proposal review prominent in Vibe Code. The shared project toolbar remains in the same place in all three views.

## Comparative tournament

The tournament compared the pre-pass generic shared header (`simple-baseline-1440.png`, `advanced-baseline-1440.png`, `vibe-after-1440.png`) with the rendered identity-row implementation at 1440×900 and 390×844. A persistent identity row was selected over icon-only differentiation because it names the workflow and, for Pro Dev, exposes Quick Open and Command Palette. The compact row uses the same typography, controls, focus treatment, and shared header as the rest of Runium; its mode accent remains restrained. At 390px, subtitles collapse and Advanced action text becomes icon-only with accessible names, leaving the editor or conversation as the working area.

| View | Category-specific comparison | Observed selection | Follow-up boundary |
| --- | --- | --- | --- |
| Simple Dev | CodePen's editor layout supports multiple source panels and a live preview, with configurable editor/preview arrangements | HTML, CSS and JavaScript remain immediately visible with the preview beneath; the compact teal identity names the edit-and-preview loop | The desktop screenshot at 1440×900 and narrow screenshot at 390×844 show the full Counter preview. This pass did not collect competitor task-time samples or exhaustively test touch resizing |
| Pro Dev | VS Code uses a far-left Activity Bar, a primary sidebar, editor groups, supporting panels and project status | Existing shared sidebar and docked editor/Problems/Preview arrangement remain dominant; the blue identity makes Quick Open and Command Palette directly discoverable | Nested Dockview split/touch ergonomics remain outside this pass and are recorded in the interaction audit |
| Vibe Code | Conversational AI tools center the prompt and project result, with source and change review available when needed | The violet identity row names the pairing workflow and review boundary; the default remains conversation and preview, with Chat/Preview/Source/Changes surfaces | Provider streaming is verified with deterministic fixtures; a live provider was not tested because server credentials were unavailable |

These are rendered workflow comparisons, not pixel-similarity scores or controlled user research. The selected layout is supported by the captured screens and interaction replay; category scores and remaining constraints are recorded in [`developer-experience.md`](../quality/developer-experience.md) and [`interaction-audit.md`](../quality/interaction-audit.md).

## Evidence and verification

The earlier `simple-baseline-1440.png`, `advanced-baseline-1440.png`, and `vibe-after-1440.png` screenshots record the layouts before this identity pass. The new `product-identity-*.png` captures show the updated desktop views, narrow layouts, and the same edited project in Vibe Source and Preview. `e2e/product-identity.spec.ts` checks view-specific identity, Quick Open and Command Palette actions with focus restoration, project continuity, shared preview, a real source edit carried through all three views, and mobile overflow.
## Organizational affiliation

Runium — By Protheus Labs. The attribution appears in About Runium and the optional sign-in dialog. Home keeps its compact Runium wordmark to preserve sidebar space. The README carries the same attribution.

Protheus Labs develops and maintains independently valuable products. Products may share engineering practices, research, agents and reusable technology while retaining independent identities, repositories and release lifecycles. Affiliation does not require shared infrastructure or authentication.

The portfolio convention is Runium, Lycium, HexLand and Quark, each attributed “By Protheus Labs” and retaining its own visual identity. This convention does not change the other products.
