# Visual Dev: Figma Design parity roadmap

Current assessments and the 0–6 scoring scale are in the [professional capability register](visual-dev-professional-register.md). The following roadmap and its earlier scoring method are historical.

Version 1 · 2026-12-29 · Baseline: integrated Visual Dev workspace

## Direction and scope

Build a professional design environment over the actual Runium project.
Authored HTML, CSS, SVG and eventually framework source remain authoritative.
The canvas is a derived view; visual operations must validate revisions, commit
through shared persistence, and support conditional undo. Local editing must
not require a hosted service. Figma Design is the interaction reference, not a
branding or file-format target. FigJam, Slides and Sites are separate products
and outside this matrix. See [architecture](../architecture/visual-dev-foundations.md)
and [acquisition research](../research/visual-dev-acquisition.md).

## Evidence and scoring

Statuses: Not started, Researching, Experimental, Partially implemented,
Functional, Competitive parity, Exceeds reference capability. A feature is
Functional only after an end-to-end supported workflow passes; an icon or input
alone does not qualify. Competitive parity requires timed, independent
comparisons with professional users. No capability has been verified at parity.

Score each dimension 0–5: 0 absent, 1 prototype, 2 narrow partial, 3 reliable
supported workflow, 4 broad verified workflow, 5 independently benchmarked.
Weights: completeness 25%, interaction 25%, source fidelity 20%, performance
10%, accessibility 10%, reliability 10%. Weighted percentage =
sum(dimension score / 5 × weight). Use N/E for unmeasured dimensions and
withhold aggregate scores until evidence exists. Record document size, hardware,
browser, timings and sample count for performance. Documentation research is
not hands-on evidence.

## Capability matrix

Reference workflows below are documentation based; see research for links.
Baseline evidence: [foundations quality report](../quality/visual-dev-foundations.md),
[architecture](../architecture/visual-dev-foundations.md),
[adapter tests](../../src/runtime/visualDev/visualDev.test.ts) and
[browser tests](../../e2e/visual-dev-foundations.spec.ts).
Statuses describe supported scope, not full reference capability. Update with
release identity and evidence as milestones land.

| Capability | Reference workflow | Runium source / current scope | Status | Gap / acquisition / verification needed | Priority |
| --- | --- | --- | --- | --- | --- |
| Canvas | Navigate a large workspace | Derived sandbox preview | Partially implemented | Single bounded viewport; infinite navigation unverified | M1 |
| Zoom and pan | Zoom to selection or fit, pan smoothly | Derived geometry | Not started | Coordinate transforms and latency benchmark | M1 |
| Frames | Resize and compare responsive frames | HTML viewport | Partially implemented | Multiple surfaces without duplicated source | M1 |
| Selection | Click nested layer | Mapped HTML references | Partially implemented | Deep cycling and runtime identity | M1 |
| Multi-selection | Shift select or marquee | HTML references | Not started | Selecto or bounded geometry; keyboard equivalent | M1 |
| Layers | Expand tree and select | Derived authored hierarchy | Partially implemented | Search, filtering, reorder and visibility metadata | M1 |
| Shapes | Draw rectangle, ellipse and line | HTML/CSS or SVG | Not started | Layout-aware insertion and undo | M1 |
| Text | Edit text directly | HTML source text replacement | Partially implemented | Selection, rich text and semantic boundaries | M1 |
| Fill | Edit solid color or gradient | Explicit CSS declaration | Partially implemented | Color picker, provenance, multiple fills | M1 |
| Borders | Adjust width, color and corners | Explicit CSS declaration | Partially implemented | Side and corner controls | M1 |
| Resize | Drag handles or type dimensions | CSS source declarations | Partially implemented | Layout aware handles, constraints and sizing | M1 |
| Move and rotate | Drag or enter values | CSS transforms / layout | Not started | Temporary feedback, validated commit | M1 |
| Duplicate | Duplicate selected layer | Bounded HTML duplication | Partially implemented | General structure and ID handling | M1 |
| Delete and group | Remove or group layers | HTML structure | Not started | Semantic grouping and safe source edits | M1 |
| Undo and redo | Reverse one operation | Conditional file inverse | Partially implemented | Conflict and reload replay in integrated view | M1 |
| Inspector | Contextual grouped controls | Source declarations and attributes | Partially implemented | Provenance, numeric scrubbing and accessible controls | M1 |
| Auto layout | Arrange nested content with gap and padding | CSS flex/grid | Not started | Intent to authored declaration mapping | M2 |
| Grid | Edit tracks, gaps and placement | CSS Grid | Not started | Track syntax and visual guides | M2 |
| Constraints | Anchor or stretch children | Layout dependent CSS | Not started | Explicit layout context; avoid absolute positioning | M2 |
| Alignment | Align and distribute selection | CSS layout | Not started | Multi-selection and snapping | M2 |
| Responsive | Compare widths and breakpoints | Browser viewport | Partially implemented | Presets, queries and comparison without source copies | M2 |
| Typography | Choose family, size and spacing | CSS declarations | Partially implemented | Font loading, mixed styles, line controls | M2 |
| Color tools | Choose color and alpha | CSS values | Not started | Tokens, recent colors and gradient stops | M2 |
| Pen and paths | Draw and adjust Bézier nodes | SVG | Not started | Evaluate Paper.js round trip and precision | M3 |
| Boolean shapes | Union and subtract paths | SVG paths | Not started | Robust curves, intersections and undo | M3 |
| Masks and clips | Clip artwork | SVG/CSS | Not started | Portable source and visual controls | M3 |
| Effects | Add shadows, blur and blend | CSS/SVG | Not started | Multiple effects and explicit provenance | M3 |
| Asset export | Export selected art | SVG/project files | Not started | Render fidelity and security checks | M3 |
| Components | Create and reuse component | Project modules or templates | Not started | Definition versus instance identity | M4 |
| Variants | Change component properties | Framework props or classes | Not started | Shared source impact and overrides | M4 |
| Variables | Bind tokens and switch modes | CSS custom properties | Not started | Aliases, modes and cycle checks | M4 |
| Shared styles | Apply text and color styles | Project CSS | Not started | Inspect existing conventions and references | M4 |
| React | Edit mapped JSX instance | JSX / TypeScript | Not started | Build instrumentation, repeated instances and props | M5 |
| Tailwind | Edit authored utilities and variants | Class expressions | Not started | Conditional classes, tokens and safe source edits | M5 |
| Prototyping | Connect events and actions | JavaScript and CSS | Not started | Supported deterministic actions versus logic | M5 |
| Animation | Edit transition timing and easing | CSS transitions/keyframes | Not started | Preview actual behavior and source provenance | M5 |
| Agent context | Share selected source with agent | Revision scoped references | Not started | Existing permission and proposal flows | M5 |
| Review | Comment on a selected element | Existing review infrastructure | Not started | Historical source references and resolution | M6 |
| Multiplayer | Collaborate with presence | Shared project authority | Researching | Separate authorization and infrastructure review | M6 |

## Milestone gates

1. **Core:** source scoped selection, canvas, layers, shape/text creation,
   contextual inspector, direct manipulation and undo. Verify durable reload,
   unsupported mappings, keyboard and narrow layouts.
2. **Layout:** flex/grid, responsive sizing, guides and distribution. Benchmark
   a responsive landing page and dashboard against actual reference sessions.
3. **Vector:** SVG paths, booleans, clips, effects and export. Test curves,
   self intersections and undo with portable SVG fixtures.
4. **Systems:** reusable components, variants, tokens and styles. Verify shared
   updates and source navigation in a component library.
5. **Application:** JSX and Tailwind adapters, events and animations. Verify
   repeated instances, conditional source and shared impact.
6. **Collaboration:** separately authorized comments, reviews and concurrent
   editing; no mandatory hosted service.
7. **Advanced parity:** revisit gaps with professional reviewers and measured
   benchmarks; parity requires task completion, speed and source quality.

## Benchmark suite

Maintain disposable fixtures for a responsive landing page, dashboard, SVG
icon, button variants, design tokens, React/Tailwind application and nested
interactive layouts. For each record actual screenshots, source diffs,
interactions, elapsed time, errors, recovery and export. Distinguish conceptual
images from rendered evidence. Independent visual and technical review and
security acceptance are required before public activation. Record evidence in
[quality](../quality/visual-dev-figma-parity.md). Keep the experimental gate
until owner approval.

## Core campaign update

Visual Dev edits shared authored source. It is not a separate document model. The browser preview is sandboxed and instrumentation is derived only.

| Area | Initial scope | Deferred |
| --- | --- | --- |
| Figma core | Canvas and layers selection, modifier selection, marquee, source navigation, contextual inspector, undo/redo | Full Figma parity, collaborative cursors |
| Professional layout | CSS flex and grid properties, sizing and spacing, viewport presets and custom dimensions, explicit simple media rules | Full constraint solver, arbitrary responsive cascade editing |
| Vector | Inline or standalone SVG, bounded primitives and attribute edits, duplication and deletion | Pen, Bézier editing, boolean operations |
| Design systems | Inspect authored simple linked CSS rules with shared impact disclosure | Token management, comprehensive cascade and component libraries |
| Framework development | Bounded native JSX text, literal attributes and inline styles; shared definitions require confirmation | Arbitrary expressions, CSS Modules, Tailwind utilities and structural JSX edits |
| Interactive design | Preview interaction mode | Prototyping and animation timelines |
| Collaboration | Shared project source and existing Git/agent boundaries | Multiplayer infrastructure |

Unknown runtime elements and dynamic JSX remain read only. Position alignment is limited to compatible positioned siblings with no existing translate; normal flow movement is limited to adjacent authored siblings. Grouping creates an actual HTML div and can change layout or semantics. Shared CSS and JSX definition edits can affect multiple instances. Preview rebuilds may reset application state.

### Core evidence reconciliation

The [core completion record](../quality/visual-dev-core-completion.md)
documents supported source edits, selection, inspector, and measured browser
interaction. The current checkout also includes a view menu entry for Visual
Dev. Multi-selection and bounded JSX editing have implementation evidence in
that record. The original matrix entries describe the earlier baseline where
they differ. Dynamic JSX, full constraint solving, vector path editing and
professional parity benchmarks remain open. No Figma parity score is assigned.

### Canvas and creation campaign

The [canvas campaign record](../quality/visual-dev-canvas-creation.md) covers
document selection, diagnostics, initial HTML creation, source native
insertion, direct static text editing, layer search and adjacent HTML
reordering. Browser evidence includes local light and dark layouts and a
mobile viewport. The original reported project, independent review and
deployed verification remain open. Drag sizing, general reparenting,
responsive comparisons and professional parity remain unverified.

The release follow-up adds direct Frame, Text and Rectangle placement on empty
HTML canvases and corrects initial document selection when an application
contains SVG assets. A browser assignment builds a landing page and dashboard
card, checks mobile rendering and reloads the saved project. General frame
reparenting, full breakpoint editing and independent professional review
remain open. See the [quality record](../quality/visual-dev-canvas-creation.md).
