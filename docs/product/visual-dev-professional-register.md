# Visual Dev professional capability register

Baseline: v0.28.5 (efc2ce1), integrated on successor e4912d9. This is a working assessment, not a claim of Figma parity. The reference workflows are based on the [Figma auto layout guide](https://help.figma.com/hc/en-us/articles/360040451373-Guide-to-auto-layout-in-Figma) and [component property guide](https://help.figma.com/hc/en-us/articles/5579474826519-Explore-component-properties), plus the existing [research](../research/visual-dev-acquisition.md). No licensed Figma session or professional reviewer was available for timed comparisons.

## Assessment method

Levels are 0 absent, 1 experimental, 2 limited, 3 reliable supported workflow, 4 broad professional functionality, 5 independently verified parity, and 6 demonstrated advantage. Scores describe the stated bounded workflow only. The dimensions below are functional completeness, visual quality, interaction efficiency, source fidelity, performance, reliability, and accessibility in that order. NE means not evaluated. These are provisional engineering assessments, not independent ratings. No aggregate percentage is calculated.

All writes must pass revision checks and the shared source transaction. Source files remain authoritative. Runtime content without a safe mapping is read-only. No capability below has independent professional sign-off. Production checks cover the specific workflows recorded in the quality report. Implementation: [PR #299](https://github.com/jakerslam/Runium/pull/299). Production verification is recorded in the [quality report](../quality/visual-dev-professional.md).

| Reference workflow | Runium implementation / source | Level | Dimensions | Limits and security | Evidence |
| --- | --- | --- | --- | --- | --- |
| Canvas pan and zoom | Bounded preview and zoom controls, derived geometry | 2 | 2/NE/2/3/NE/2/2 | No infinite canvas or zoom-to-selection | [Workspace](../../src/components/Utilities/VisualDevWorkspace.tsx) |
| Responsive frames | Desktop, tablet and mobile compare from one compiled document | 2 | 2/NE/2/3/NE/2/2 | Comparison is read-only; iframe sandbox, shared source | [Comparison](../../src/components/Utilities/VisualViewportComparison.tsx), [browser](../../e2e/visual-dev-professional.spec.ts) |
| Selection and marquee | Rendered mapping and selection bridge | 2 | 2/NE/2/3/NE/2/2 | Dynamic elements may be read-only | [Bridge](../../src/runtime/visualDev/bridge.ts), [workspace tests](../../e2e/visual-dev-workspace.spec.ts) |
| Layers and search | Authored hierarchy, search and selection | 2 | 2/NE/2/3/NE/2/2 | No virtualized tree or arbitrary runtime identity | Workspace tests |
| Snapping and measurement | Cached target geometry during drag | 2 | 2/NE/2/2/2/2/NE | Bounded target count, invalidated on scroll and resize | [Snap tests](../../src/runtime/visualDev/snapping.test.ts) |
| Resize and movement | Bounded handles and source transforms | 2 | 2/NE/2/2/NE/2/2 | No general rotation or multi-transform; bounded HTML reparenting is documented below | Workspace tests |
| Frames and shapes | HTML insertion and bounded SVG | 2 | 2/NE/2/3/NE/2/2 | No full vector network | [Source tests](../../src/runtime/visualDev/visualDev.test.ts) |
| Auto layout | CSS row, column, block and grid controls | 2 | 2/NE/2/3/NE/3/2 | Inline overrides can affect cascade; multi-selection requires review | [Layout tests](../../src/runtime/visualDev/layout.test.ts), [browser](../../e2e/visual-dev-layout.spec.ts) |
| Grid tracks and sizing | CSS track and size inputs | 2 | 2/NE/2/3/NE/2/2 | No visual track handles or arbitrary placement | Layout tests |
| Responsive overrides | Edit matching linked CSS rule and bounded media query | 2 | 2/NE/2/3/NE/2/2 | Shared scope requires acknowledgment, ambiguous selectors rejected | [Responsive source](../../src/runtime/visualDev/responsive.ts), browser |
| Container queries | No visual workflow | 0 | 0/NE/0/NE/NE/NE/NE | Manual source editing | None |
| Typography | Contextual CSS properties | 2 | 2/NE/2/2/NE/2/2 | No rich text, font discovery or reusable text styles | [Inspector tests](../../src/runtime/visualDev/visualInspector.test.ts) |
| Color and appearance | CSS color, border and radius controls | 2 | 2/NE/2/2/NE/2/2 | No complete gradient stop, effects or eyedropper workflow | Inspector tests |
| Vector paths | Bounded SVG attributes and shape insertion | 1 | 1/NE/1/2/NE/1/1 | No pen, node handles or boolean operations | Source tests |
| SVG import and export | Project source assets and archive export | 2 | 2/NE/1/3/NE/2/NE | No dedicated vector export workflow | Source tests |
| Components | Static React export discovery and same-module static JSX extraction | 2 | 2/NE/2/3/NE/2/2 | No prop, slot, variant or cross-file instance editor | [Component tests](../../src/runtime/visualDev/components.test.ts) |
| Variants and slots | Source editing through Pro Dev | 0 | 0/NE/0/NE/NE/NE/NE | No visual prop or slot editor | None |
| Tokens and aliases | Unambiguous top-level CSS custom properties, usage, rename and value edits | 2 | 2/NE/2/3/NE/2/2 | Scoped and ambiguous tokens excluded, cycles rejected, shared changes confirmed | [Token tests](../../src/runtime/visualDev/tokens.test.ts) |
| Theme modes | Existing CSS authored by developer | 1 | 1/NE/1/3/NE/1/NE | No theme collection manager | Token tests |
| Shared libraries | Project source discovery | 1 | 1/NE/1/3/NE/1/2 | Cross-project sync and permissions gated | Component tests |
| JSX mapping | Limited static JSX source mapping | 2 | 2/NE/2/3/NE/2/2 | Expressions and runtime instances remain read-only | [JSX adapter](../../src/runtime/visualDev/jsx.ts) |
| CSS provenance | Computed values and limited linked-rule targeting | 2 | 2/NE/2/2/NE/2/2 | Full cascade explanation and shared rule editing incomplete | Responsive source |
| Prototype interactions | Use preview interaction mode | 1 | 1/NE/1/2/NE/1/2 | No visual event or navigation authoring | Workspace tests |
| Animation | CSS can be authored in source | 0 | 0/NE/0/NE/NE/NE/NE | No timeline or visual keyframes | None |
| Vibe handoff | Revision-bound selected element and CSS context | 2 | 2/NE/2/3/NE/2/2 | No automatic submission or permission expansion | [Context tests](../../src/runtime/visualDev/visualContext.test.ts), [browser](../../e2e/visual-dev-professional.spec.ts) |
| History and undo | Conditional source transaction and shared persistence | 2 | 2/NE/2/3/NE/3/2 | No named visual checkpoints or comments | Source and workspace tests |
| Collaboration | Local project only | 0 | 0/NE/0/NE/NE/NE/NE | Multiplayer requires separate authorization and infrastructure | None |
| Keyboard and accessibility | Labeled controls and keyboard interaction | 2 | 2/NE/2/2/NE/2/2 | Independent assistive technology review outstanding | Workspace tests |
| Performance | Synthetic source mapping and snap benchmark | 1 | 1/NE/NE/NE/2/NE/NE | Not a full workspace frame-rate measurement | [Benchmark](../quality/evidence/visual-dev-professional/benchmark.json) |

The earlier [roadmap](visual-dev-figma-parity.md) is retained for historical context. See the [quality report](../quality/visual-dev-professional.md) for current test evidence and remaining milestones.

The [interaction milestone](../quality/visual-dev-interaction-milestone.md) records HTML layer placement, static component extraction, browser evidence and remaining limits.
