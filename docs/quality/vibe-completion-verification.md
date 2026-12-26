# Vibe Code verification record

## Behavioral evidence

- The focused browser suite passed 20 tests, including independent task and thread drafts, switching during generation, reviewed changes, source references, Git changes, preview continuity, mobile controls and provider recovery.
- Axe WCAG 2 A/AA and 2.1 A/AA checks passed on the populated Vibe workspace in light and dark modes with reduced motion enabled. This automated check does not replace an independent assistive-technology review.
- A bounded real Runium source file was imported, reviewed through a deterministic provider fixture, accepted and inspected across Pro Dev and Vibe Code. See `e2e/vibe-runium-dogfood.spec.ts`.
- Git comparison uses repository HEAD and current editor buffers, and identifies preexisting changes separately from proposals. Browser and unit tests cover this path.
- Local Ollama qwen3.5:4b answered through the paired bridge and produced a reviewed, applied HTML edit in an isolated browser project. Structured output is requested for explicit edit prompts. Earlier qwen2.5:0.5b and unconstrained qwen3.5:4b attempts produced incorrect or malformed edits. Model quality remains variable.
- Hosted provider responses are fixture-verified. No paid provider request was made. The live replay is `scripts/dogfood-vibe-local.mjs` with `RUNIUM_DOGFOOD_ORIGIN`, `RUNIUM_DOGFOOD_MODEL` and optional `RUNIUM_DOGFOOD_EDIT=1`.

## Visual and performance evidence

Before images are in [Vibe craftsmanship evidence](evidence/vibe-craftsmanship/). Populated task workspace screenshots are in [Vibe completion evidence](evidence/vibe-completion/). Screenshots use deterministic provider fixtures.

One local browser run measured 3,489 ms to open Vibe, 206 ms for a 120-section response, and 25–484 ms for inspection controls. A later single-worker run measured 1,370 ms cold opening, 145 ms for the long response, 10–159 ms for panels, 454 ms for a 1,200-line new-file diff and 119–141 ms for warm thread round trips. These timings include browser automation. After two warm-up cycles and ten Simple/Pro/Vibe round trips, Chromium reported 36.4 MB, 37.8 MB and 37.6 MB of JavaScript heap after forced garbage collection. Round trips took 337–898 ms including three view switches and browser automation. This short run does not establish long-session memory behavior.

## Regression and release boundaries

The earlier full browser run reported 190 passed, 41 failed and 10 skipped. GitHub CI subsequently reported 192 passed, 41 failed and 12 skipped. Representative failures also reproduced on clean main. Other open pull requests address workspace and navigation failures. A green full browser run is still required before release. No Vercel production verification is claimed.

Concurrent autonomous writes remain deferred until isolated workspaces, conflict detection and explicit integration are available. Hosted live edits and full-repository agent Dogfood remain unverified. Bounded reviewed proposals work, but full replacement readiness is not established.

## Checks

Production type checking, build, health and file-size ratchet results are recorded in the pull request. The unit suite passed 495 tests with two workers after merging main 967c623 and connecting Development Coordination tasks. The focused browser suite passed 19 tests after that merge. Three additional opt-in bounded source reviews passed for PsychMap, Namespace Analyzer and Lyceum using fixture responses. One earlier concurrent run timed out in the Vue SCSS test and passed on rerun.

The final local checks passed type checking, production build, health and the source-file ratchet. Vercel reported a deployment rate limit on the latest preview. Production deployment verification remains outstanding.
