# Vibe Code verification record

## Behavioral evidence

- The focused production browser suite passed 26 tests, including independent task and thread drafts, switching during generation, reviewed changes, source references, Git changes, preview continuity, mobile controls and provider recovery.
- Axe WCAG 2 A/AA and 2.1 A/AA checks passed on the populated Vibe workspace in light and dark modes with reduced motion enabled. This automated check does not replace an independent assistive-technology review.
- A bounded real Runium source file was imported, reviewed through a deterministic provider fixture, accepted and inspected across Pro Dev and Vibe Code. See `e2e/vibe-runium-dogfood.spec.ts`.
- Git comparison uses repository HEAD and current editor buffers, and identifies preexisting changes separately from proposals. Browser and unit tests cover this path.
- Local Ollama qwen3.5:4b answered through the paired bridge and produced reviewed, applied edits in isolated browser projects. A bounded Runium TSX source edit also passed a TypeScript syntax-tree comparison against the original after removing the requested comment. Set RUNIUM_DOGFOOD_RUNIUM_SOURCE=1 with RUNIUM_DOGFOOD_EDIT=1 to replay it. Structured output is requested for explicit edit prompts. Earlier qwen2.5:0.5b and unconstrained qwen3.5:4b attempts produced incorrect or malformed edits. Model quality remains variable.
- Hosted provider responses are fixture-verified. No paid provider request was made. The live replay is `scripts/dogfood-vibe-local.mjs` with `RUNIUM_DOGFOOD_ORIGIN`, `RUNIUM_DOGFOOD_MODEL` and optional `RUNIUM_DOGFOOD_EDIT=1`.

## Visual and performance evidence

Before images are in [Vibe craftsmanship evidence](evidence/vibe-craftsmanship/). Populated task workspace screenshots are in [Vibe completion evidence](evidence/vibe-completion/). Screenshots use deterministic provider fixtures.

One local browser run measured 3,489 ms to open Vibe, 206 ms for a 120-section response, and 25–484 ms for inspection controls. A later single-worker run measured 1,370 ms cold opening, 145 ms for the long response, 10–159 ms for panels, 454 ms for a 1,200-line new-file diff and 119–141 ms for warm thread round trips. These timings include browser automation. After two warm-up cycles and ten Simple/Pro/Vibe round trips, Chromium reported 36.4 MB, 37.8 MB and 37.6 MB of JavaScript heap after forced garbage collection. Round trips took 337–898 ms including three view switches and browser automation. This short run does not establish long-session memory behavior.

## Regression and release boundaries

The integrated local browser run passed 241 tests with 15 skipped in 8.2 minutes. Earlier runs reported 41 failures, including representative failures reproduced on clean main. The integrated branch includes shared workspace fixes and updated acceptance tests. GitHub browser, layout and visual replay checks passed for the PR. The subsequent main release workflow passed all jobs at f61ed4e, including browser tests. GitHub Pages deployed that commit successfully. Vercel remains rate limited and production is unverified.

Concurrent autonomous writes remain deferred until isolated workspaces, conflict detection and explicit integration are available. Hosted live edits and full-repository agent Dogfood remain unverified. Bounded reviewed proposals work, but full replacement readiness is not established.

## Checks

Production type checking, build, health and file-size ratchet results are recorded in the pull request. The final unit suite passed 501 tests with two workers after merging main 967c623 and connecting Development Coordination tasks. The focused development browser suite passed 23 tests after that merge, and the final production browser suite passed 26 tests. Three additional opt-in bounded source reviews passed for PsychMap, Namespace Analyzer and Lyceum using fixture responses. One earlier concurrent run timed out in the Vue SCSS test and passed on rerun.

The final local checks passed type checking, production build, health and the source-file ratchet. Vercel reported a deployment rate limit on the latest preview. Production deployment verification remains outstanding.

## Release outcome

PR #182 merged as 6d0d05f. The main release run at f61ed4e includes the later Pro Dev merge. The initial main runs were canceled by the newer push; the replacement release and Pages runs succeeded. See [release workflow](https://github.com/jakerslam/Runium/actions/runs/51930889257) and [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/51930889214).
