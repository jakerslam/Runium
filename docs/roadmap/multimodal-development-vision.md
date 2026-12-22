# Multimodal development vision and strategic roadmap

Prepared 2026-12-22. **This is long-term product direction and research status, not authorization to implement new views.** The current user instruction is to complete the scoped CodePen 2.0 parity milestone before any new development view begins; further expansion also needs explicit approval.

## Vision

Runium may grow into one project with multiple authoring interfaces. A user should be able to work in a compact playground, a professional workbench, a conversational agent flow, a visual editor, or a block editor while retaining the same portable project wherever each interface supports the project.

This direction is not a claim that Runium invented multimodal software authoring. [Replit](../references/ai-development.md#replit), [Onlook](../references/visual-design.md#onlook), [Builder.io](../references/visual-design.md#builderio), [Bolt](../references/ai-development.md#bolt), Figma’s Dev Mode, and [Microsoft MakeCode](../references/block-programming.md#microsoft-makecode-and-pxt) already combine or connect multiple authoring modes. The opportunity worth testing is the cohesion of a local browser workspace with project-level source ownership, clear view boundaries and reviewed changes.

| Potential view | Primary job | Status |
| --- | --- | --- |
| Simple Dev | Quick frontend experiment | Existing view; maintain |
| Advanced Dev | Multi-file professional editing and project tools | Existing view; maintain |
| Vibe Code | Conversational, agent-assisted edits with review | Existing view; provider workflow remains partially verified |
| Visual Design | Visual manipulation of a rendered application tied to source | Proposed future feasibility study; not approved for implementation |
| Block Coding | Compose a bounded program visually and switch to supported text | Proposed future feasibility study; not approved for implementation |

Cloud runtimes and agent orchestration may be integrations inside these existing views. They do not automatically require another view.

## Proposed product principles

1. **One project:** All compatible views work on the same project files, assets, dependency declarations, runtime settings and revision history. A view does not create a private copy that silently diverges.
2. **Multiple authoring interfaces:** Code is the precise, portable base. Visual editing handles appearance/layout where a framework adapter can map edits safely. Blocks handle a deliberately supported visual language. Agents propose and explain changes. Simple Dev remains available for quick work.
3. **Source ownership:** Project source remains inspectable, editable, exportable and independently runnable. A proprietary structured format cannot become the sole copy of a project without a separate product decision.
4. **Safe bidirectional transformations:** Round-trip support is declared per framework/language subset. Preserve unsupported syntax, show fidelity limits before a change, preview patches, and never silently discard source.
5. **Deterministic first:** Formatting, CSS values, supported syntax transforms, validation and serialization use deterministic code. AI is optional for semantic intent and cannot become a requirement for ordinary formatting or visual property edits.
6. **Progressive complexity:** Views and controls appear when relevant. New interfaces must not make the default workspace harder to use.
7. **Acquisition first:** Review maintained implementations, licenses, package health and security boundaries before writing complex editor infrastructure.
8. **Reviewable agent action:** Every mutation has an owner, target revision, permission scope, visible result, cancellation path and recoverable checkpoint.

## Current Runium status

The current browser-native CodePen campaign has a scoped capability closure in the [parity matrix](../parity/codepen-2.md). PRs #26–#31 are merged and main merge `080cec3a4bce0e7238eaae9ef1c683833cf913d9` is deployed on the production alias; critical workflow replays pass as recorded in [production verification](../quality/production-verification.md). The temporary Vercel rate limit reported for PR #26 was resolved by later main deployments. The current feature scope is closed; separate demand, independent-review and physical-accessibility gates remain explicit.

| Category | Current direction/status |
| --- | --- |
| **Committed** | Maintain and release the existing Simple Dev, Advanced Dev and Vibe Code workflows; keep their shared project/source model; close documented regressions; preserve the scoped browser-native CodePen campaign and report real limitations. See [parity matrix](../parity/codepen-2.md). |
| **Committed** | Maintain production and release evidence. PR #31’s exact merge SHA is deployed; rename, Stop Preview and the other scoped release workflows replayed successfully against production. See [production verification](../quality/production-verification.md). |
| **Proposed** | A future Visual Design feasibility tournament using bounded HTML/CSS and registered-component/React fixtures. See [visual feasibility](visual-design-feasibility.md). |
| **Proposed** | A future Block Coding feasibility tournament using an explicit JavaScript subset, Blockly and MakeCode-style preservation rules. See [block feasibility](block-coding-feasibility.md). |
| **Proposed** | User-level view visibility/order/default customization if real user demand shows the current selector becomes crowded. Specification only: [workspace view customization](workspace-view-customization.md). |
| **Proposed** | Optional integration boundaries for remote runtimes or third-party agent orchestration if repeated user workflows need them. No specific provider/runtime is selected. |
| **Deferred** | Any new development view or editor mode until the gates below pass and implementation is explicitly approved. |
| **Deferred** | Unrestricted Node/npm/server execution, managed cloud containers, full VS Code extension compatibility, hosted project accounts/realtime collaboration, public social discovery and a Runium-owned asset CDN. See [parity deferrals](../parity/codepen-2.md#explicit-deferrals). |

“Proposed” means a candidate for study, not scheduled work. “Committed” describes existing work or the ongoing release obligation; it does not promise broad hosted parity.

## Demand-driven direction selection

For each candidate, collect evidence before scoring: repeated use sessions, task outcomes, direct observation, support reports, user interviews tied to a recent task, and a count of affected users. Keep direct observations separate from stated preferences. Five consistent external users is the first adoption threshold; a single feature request does not satisfy it.

### Decision scorecard

Rate each item from 1 (weak) to 5 (strong) and attach evidence and confidence. Do not sum a score until hard gates pass.

| Dimension | Questions |
| --- | --- |
| Observed demand and user impact | How many returning users hit this workflow? How often? Does it block work or cost time? |
| Recurring unmet need | Does the same friction recur across users and sessions after current workarounds are understood? |
| Differentiation | Is there a specific advantage against products with comparable capabilities? Can users identify it in a real task? |
| Technical feasibility | Can a bounded slice work on representative projects? What fails, and can failure preserve source? |
| Architectural leverage | Does it improve the one-project model or add reusable adapters/controls that benefit other work? |
| Internal usefulness | Does it improve Runium-in-Runium workflows or development/maintenance? Is this evidence representative of external users? |
| Development effort | Initial implementation, integration, migration and testing effort. |
| Maintenance burden | Framework churn, supported versions, issue response, test matrix, license obligations and dependency ownership. |
| Operating cost | Hosting, model/runtime, storage, bandwidth, rate limits, support and abuse response. |
| Security and privacy | Code execution, credentials, network access, source upload, workspace permissions, sandbox boundary and data retention. |

For internal ordering, score benefit dimensions separately from cost/risk dimensions and show evidence confidence alongside the result. An average is a conversation aid, not a forecast. A low-confidence high score triggers research. A security, licensing or unrecoverable-source issue is a stop condition regardless of score.

Candidate options to compare after the gates: Visual Design, Block Coding, Cloud Development, Agent Orchestration, or bounded Advanced Dev improvements. Do not assume one needs a separate view.

## Required expansion gates

Before a major product expansion starts:

1. The current browser-native CodePen parity scope has a clear closure record and no release blockers mislabeled as complete.
2. The latest release is stable on production and its critical workflows have been replayed against the exact merged SHA. PR #28 is deployed and its Stop Preview regression passed 3/3 on the production alias. This production gate is **closed** for the current release; external user-demand gates remain open.
3. At least five external developers use Runium consistently enough to provide task-based evidence. Current docs set this as the adoption goal; the verified count is **not documented**.
4. Repeated unmet needs are observed, with frequency and severity stated only as far as the evidence supports.
5. Current implementations and licenses have been researched; a shortlist includes one build candidate and a real “do nothing/extend current view” baseline.
6. A bounded feasibility tournament demonstrates task outcomes, transform fidelity, failure recovery, performance and maintenance surface on the same fixtures.
7. Candidate directions are compared on the scorecard above and reviewed against the one-project/source-ownership principles.
8. The product owner explicitly approves the chosen implementation scope.

Until all gates pass, continue maintenance, evidence collection, documentation and small fixes to existing committed workflows. This document does not open an implementation gate.

## Tournament brief

Every feasibility tournament should use the same fixture matrix and include:

- A new project and a representative existing project.
- Normal user edits, responsive/edge cases, and deliberately unsupported constructs.
- A change preview, cancellation, stale-source handling, undo/redo and source export.
- Measurement of task completion, errors, time, editor/preview response, memory and bundle cost where relevant.
- A visible unsupported-state path that preserves the original source.
- License, maintainer health, dependency, security and operating-cost review.

Accept a bounded adapter only when supported transformations are clear, deterministic and regression-tested. Reject universal-compatibility claims that cannot be proven on the fixtures.

## Playbook and evidence

The [Runium-in-Runium dogfooding playbook](../dogfooding.md) now requires a product/reference review and demand gate before major workflow expansion. Keep the existing [competitor pain register](../research/competitor-pain-points.md) as the source for reported pain, and use the [competitive advantage register](../quality/competitive-advantages.md) for claims about Runium. Product capabilities are indexed in [the reference library](../references/README.md).
