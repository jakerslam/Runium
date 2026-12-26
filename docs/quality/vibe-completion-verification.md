# Vibe Code verification record

## Baseline and scope

Main was f89c4a3, version 0.7.0. The Pages workflow for that commit succeeded. No Vercel production verification was performed. The campaign preserves the shared project, editor, preview, terminal and approval services.

## Behavioral evidence

- Task creation, independent drafts, collapse, reload and explicit shared findings are exercised in `e2e/vibe-tasks.spec.ts`. Existing Vibe tests cover context, review, view switching and streaming fixtures.
- Historical running activity is marked interrupted on reload. Unit tests cover activity and task storage isolation.
- Local Ollama 0.40.26 answered a real request through the paired bridge using qwen2.5:0.5b. One measured request completed in approximately 1.4–2.9 seconds. A subsequent live edit generated a reviewable proposal that omitted the requested comment. The dogfood script rejected it before application. This is a model-quality blocker for the full live editing workflow.
- Hosted provider responses remain fixture-verified. No paid provider request was made in this campaign.
- Opt-in local replay is available through `scripts/dogfood-vibe-local.mjs`. Set `RUNIUM_DOGFOOD_ORIGIN` to the local server origin and `RUNIUM_DOGFOOD_EDIT=1` to attempt a reviewed edit in an isolated browser project.

## Visual and performance evidence

Existing before images are in [Vibe craftsmanship evidence](evidence/vibe-craftsmanship/). Populated task workspace screenshots are in [Vibe completion evidence](evidence/vibe-completion/). The screenshots use deterministic provider fixtures.

A local browser run measured 1,424 ms to open Vibe, 71 ms for the 120-section fixture, and 12–78 ms for inspection controls. These timings include browser automation and are not production guarantees. Sustained memory growth and independent accessibility review remain unverified.

## Regression and release boundaries

The full browser run reported 190 passed, 41 failed and 10 skipped. Failures were primarily Pro Dev, explorer and other workspace workflows. A separate clean-main comparison reproduced failures for advanced-panel geometry, asset move and explorer file actions. Other failures require individual triage. The Vibe tests in that run passed. No full-suite or production deployment success is claimed.

Concurrent autonomous writes remain deferred until isolated workspaces, conflict detection and explicit integration are available. Hosted live edits and representative full-repository Dogfood remain incomplete. Vibe can support bounded conversations and reviewed proposals, but the evidence does not establish full replacement readiness.

## Final checks

- `pnpm typecheck`, `pnpm test` (481 tests), `pnpm check:health`, `node scripts/check-file-size.mjs` and `pnpm build` passed.
- Focused Vibe browser suite passed 12 tests. A separate per-thread model selection test passed after adding it to the task suite.
- The full browser run preceded the final local proposal and activity persistence changes. Focused checks were rerun after those changes.
