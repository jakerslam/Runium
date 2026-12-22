# Visual Design feasibility assessment

Status: **proposed research only; no implementation authorization**. Reviewed 2026-12-22 from product documentation, maintained repositories and architecture descriptions.

## Question

Can Runium support direct visual edits to an existing project while keeping standard source files authoritative, edits reversible and unsupported structures intact?

The market has precedents with different tradeoffs: [Onlook](../references/visual-design.md#onlook) targets a local rendered app and source; [Builder.io](../references/visual-design.md#builderio) and [Puck](../references/visual-design.md#puck) use registered components/data models; [GrapesJS](../references/visual-design.md#grapesjs) provides a structured web-builder model; Figma/Webflow own a design/document or site model. No reviewed product establishes safe arbitrary-framework round-tripping as a solved universal capability.

## Candidate boundaries

| Candidate | Feasibility | Supported editing | Hard boundaries / risks | Assessment |
| --- | --- | --- | --- | --- |
| Vanilla HTML/CSS | Highest for static, simple pages | Select simple rendered element; edit text and explicit style declarations; add/remove supported nodes only if mapped to authored markup | Runtime DOM may be generated; selector specificity and cascade create ambiguity; shared classes/styles affect many nodes; pseudo-elements and responsive rules may not map to one declaration | Best first fixture for defining source-map and conflict rules; not proof for frameworks |
| React + Tailwind | Medium for constrained JSX and utility-class projects | Select rendered component; map to JSX location; add/remove or replace known class tokens; edit registered component props | Runtime DOM-to-JSX mapping is not guaranteed; React internals are not stable public source maps; loops/conditionals/portals/suspense/dynamic props can produce repeated or missing nodes; Tailwind class can be shared or composed | Strong candidate for a bounded adapter tournament because Onlook demonstrates product precedent; no universal claim |
| Vue adapter | Medium-low; separate compiler integration | Static SFC template and explicit class/style/prop subset, using Vue compiler source locations | Scoped CSS, directives, slots, generated nodes, transitions and dynamic expressions need preservation; mapping differs from React | Separate maintained adapter and fixture suite; do not inherit React assumptions |
| Svelte adapter | Medium-low; separate compiler integration | Static component template and supported attributes/styles using Svelte compiler metadata | Compile-time transformations, directives, actions, snippets, slots and generated DOM complicate runtime mapping; version-specific AST APIs | Separate adapter candidate only if demand supports it |
| Registered-component editor | High for known component sets | Edit declared component properties, text, slots and layout fields; store/render a bounded schema | Requires component registration and schema upkeep; often edits JSON/content instead of source; conditional behavior and arbitrary user code are opaque | Safest bounded way to ship useful visual composition, but source-of-truth policy must be resolved first |
| Arbitrary framework round-trip | Low/unproven | No general promise | Runtime DOM erases source intent; code can be generated, transformed or shared; CSS cascade and component abstraction are not invertible; unsupported edits can change semantics | Not an initial target; reject universal support claims |

## Proposed shared engine and adapter boundary

If evidence later justifies implementation, keep a small shared engine and put source knowledge in explicit adapters:

1. **Project snapshot:** Read current files and revision identity through one project API. Every proposed edit declares the revision it was based on.
2. **Preview/selection layer:** Map a selected runtime node to an adapter result with component identity, source span, candidate style declarations, confidence and supported actions. A selection without a trustworthy source mapping stays inspect-only.
3. **Adapter parser/model:** Parse only the language/framework subset claimed. Use public compiler/parser APIs and retain comments/formatting where possible.
4. **Transform transaction:** Create deterministic file patches with before/after ranges and rationale. Avoid writing through browser-rendered DOM serialization as if it were authored source.
5. **Review and recovery:** Show changed files/lines, stale revision conflicts, unsupported edits, undo/redo and checkpoint restore. Compile and render before final apply where possible.
6. **Capability registry:** Report each action as supported, inspect-only or unsupported for the active file/framework. A missing adapter must never guess.

This is a proposed architecture, not committed implementation work.

## Main technical risks

- **DOM-to-source mapping:** DevTools-style source maps and component runtime metadata can identify some source locations, but production builds, third-party components and generated DOM vary. A heuristic selector-to-text search is insufficient for safe edits.
- **AST edits and formatting:** AST transforms preserve semantics better than DOM serialization, but serializers can reorder/normalize code and erase comments. Source spans plus narrow edits may preserve more authored text; each adapter must test this.
- **Shared CSS:** A rendered style can come from inherited properties, several class selectors, inline styles, variables, media queries, cascade layers or computed browser defaults. UI must show which source rule will change and whether multiple nodes are affected.
- **Component versus instance:** Editing a component definition can alter all instances; editing an instance may require a prop override or new variant. Make this scope explicit before applying.
- **Generated structure:** Loops, conditions, portals, slot composition, hydration, virtual lists and runtime insertion mean one selected DOM node may map to zero, one or many source nodes.
- **Dynamic rendering:** A screenshot/DOM state is one runtime state. A change must not assume hidden states, async content, authentication paths or responsive breakpoints are represented.
- **Tailwind composition:** Class strings can be conditional, merged, generated from tokens or split across helpers. Direct token replacement should be bounded to literal, statically understood class lists.
- **Regression risk:** A successful edit at one viewport is not enough. Re-render at target and neighboring breakpoints, run existing tests if present, and preserve the pre-change preview/source on failure.

## Bounded tournament proposal

After roadmap gates pass, compare a small Onlook-inspired React/Tailwind adapter, Puck-style registered components and a vanilla static editor. Use fixtures covering static content, repeated component instances, conditional rendering, a shared class, responsive CSS, Tailwind class composition and generated content. Measure the same selection/text/color/spacing/layout tasks; count mappings that are exact, ambiguous, unsupported or destructive. Include a fixture with comments and unusual formatting to test source preservation.

Acceptance should require: no silent data loss; stale-source rejection; reversible patch review; supported actions explained before mutation; and a stable same-source result after edit, save, reload and manual code change. This tournament does not authorize implementation.
