# Vibe Code dogfood and interaction evidence

Prepared 2026-12-22. All generated model replies in this report came from deterministic Playwright fixtures. These are UI, proposal and preview acceptance results, not evidence of model quality or live provider uptime.

## Workflows replayed

| Workflow | UI path and evidence | Outcome | Limit |
| --- | --- | --- | --- |
| A — create an application | A fixture proposes three files for a responsive MarketDemand utility. The user opens Changes, reviews and accepts all, then operates the resulting preview at desktop and 390 px. Captures: [desktop](../design/evidence/vibe-code-marketdemand-1440.png) and [mobile](../design/evidence/vibe-code-marketdemand-390.png). | One group accept updates the shared project. The price slider changes the computed orders. No horizontal overflow is asserted at the narrow preview. | The source and model explanation are fixed fixture content. This does not verify live generation or correctness on an arbitrary project. |
| B — modify a multi-file project | Proposal fixtures create/update, rename, delete and add a dependency across the same project. The Source surface shows accepted files; Advanced Dev's Packages view shows the dependency. | Change review and shared-project propagation are exercised across Vibe and Advanced Dev. | No imported third-party app or real user project was edited by a model. |
| C — recover from a conflict/interruption | A pending proposal is made stale by manually editing its target in Source. Accept is blocked and the user rejects the proposal. A delayed stream is stopped and a failed request is retried. | Newer source is preserved; no incomplete answer is presented as finished; the composer prompt is restored for retry. Group acceptance preflights all proposals before one project update. | This is deterministic concurrency and failure simulation, not a real network loss or live semantic debugging task. Full checkpoint restore after a live model fix was not performed. |
| D — mixed authoring | Switch among Simple Dev, Vibe Code and Advanced Dev; inspect shared Source/Preview; switch projects with unsent drafts. | Project identity remains shared and drafts stay isolated between projects. A new vanilla HTML project includes the requested linked `style.css` and `script.js` files. | Local Chromium emulation does not cover a physical mobile keyboard, screen reader or touch hardware. |

## Provider configuration

The Provider settings dialog lets the user choose OpenAI or Ollama Cloud, enter a key, load model IDs, optionally test a selected model and then chat. `e2e/dogfood-campaign.spec.ts` uses a synthetic fixture key; it checks the key reaches only the Runium route in that test, does not appear in local storage, and is cleared by reload. Do not treat this as a live provider result. The supplied user key was not inserted into test tooling or stored in the repository; a user can paste it into Provider settings for an account-specific check.

## Responsive and interaction evidence

- The Vibe layout browser acceptance checks widths of 390, 768, 1024, 1280, 1440 and 1920 CSS pixels plus 110% zoom, panel resize/collapse persistence, and a reduced 540 px mobile visual viewport.
- Existing captures show conversation, context picker, history, change diff, provider settings, market preview and collapsed panel. Provider screenshot content is synthetic and does not contain a real key.
- The code-block Copy test checks the exact source copied without Markdown fences.
- E2E workflows exercise send/stop, error/retry, draft reload, project isolation, proposal review, stale conflict, the custom dropdown model picker and preview continuity.

## Performance evidence and limits

Browser acceptance verifies bounded viewport geometry and repeated view/resize/menu workflows. In one local Chromium stress run, 50 view switches had a 40 ms median and 65 ms p95; 30 resizes, 30 menu cycles and 20 maximize/restore cycles completed in 7,431 ms total. A separate general workspace baseline measured workspace-to-preview at 867 ms, preview updates at 110–144 ms, file switch at 260 ms, and a 2,000-line paste becoming visible in 27.1 ms; the browser JS heap reading stayed at 91.7 MB before/after. These figures are single-run local measurements, not Vibe streaming or diff measurements. They do not isolate Vibe-only time-to-first-token, incremental Markdown rendering cost, diff-render latency, heap growth across long conversations, or provider latency. Deterministic route fixture time is not provider latency. Record those measurements separately with a real supported browser/device and a user-authorized provider session before making Vibe speed or memory claims.

## Open checks

- User-entered live OpenAI/Ollama model listing, test prompt, streaming, returned usage and cancellation.
- Production replay of provider setup and a fixture-free Vibe request after the campaign commit is deployed.
- Real mobile touch/keyboard and assistive-technology review.
- Long conversation/memory test and isolated streaming/diff performance measurement.

## Local release check

The final local run passed 331 unit tests across 74 files, TypeScript checking, the production Vite build, and 106 of 107 browser tests. The one skipped test requires private GitHub test credentials. `corepack pnpm audit --prod` reported zero known advisories. The live-provider checks above are intentionally separate from the fixture pass.

See [competitive assessment](../references/vibe-code-competitive-assessment.md), [provider integration](../roadmap/vibe-provider-integration.md), [security review](../security/vibe-code-security-review.md), and [friction register](real-world-friction-register.md).
