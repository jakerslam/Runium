# Campaign release evidence

**Application** [Runium](https://runium.vercel.app/)

**Merged change** [PR #24](https://github.com/jakerslam/Runium/pull/24), `fb03a66694f5fb06f6f966c73e3bdc8f242c5058`.

## Release gates

| Gate | Evidence |
| --- | --- |
| Implementation | Browser compiler and dependency refinements, project-scoped detached preview reconnection, revision comparison and build manifests, dockable terminal, responsive workbench, embed fixes and isolated Vibe drafts. |
| Local and CI | 317 unit tests passed across 72 files. Typechecking and production build passed. The [final PR release run](https://github.com/jakerslam/Runium/actions/runs/50947811070) passed 98 browser tests with one credential-gated skip and published the versioned archive. GitGuardian passed on the final PR head. |
| Independent review | [Baseline](campaign-independent-baseline.md), [candidate review](campaign-candidate-review.md), and [final replay](campaign-final-replay.md) record findings and refinements. |
| Deployment | Vercel deployment `dpl_BYKca7YNyb5EeeeGuMcajkenkMPz` reported READY with the exact merge SHA above and `runium.vercel.app` as an alias. PR previews encountered a build-rate limit, while the production deployment succeeded. |
| Live workflows | 15 Chromium checks passed against the public alias. Coverage included external cross-origin embeds, mixed-template compilation and export, mobile pane selection, history recovery, detached preview, terminal sessions and resizing, Vibe draft isolation, docking, and popup recovery. |
| Pages | The [main Pages workflow](https://github.com/jakerslam/Runium/actions/runs/50948714578) succeeded. The earlier user-owned publication smoke remains documented in [production verification](production-verification.md). |

## Production screenshots

Desktop Advanced Dev with the terminal docked below the editor, captured from the public alias.

![Desktop terminal](evidence/campaign-production/advanced-terminal-1440.png)

Mobile Advanced Dev with Terminal selected in the workspace panel picker.

![Mobile terminal](evidence/campaign-production/advanced-terminal-390.png)

## Boundaries

The live replay used a fresh Chromium context and one worker. Source-module tests require Vite and run in development and CI. Physical touch, screen readers, live AI provider generation and authenticated CodePen task comparisons remain unverified. Browser-native processors and terminal commands have documented limits. Hosted collaboration, unrestricted execution and a managed asset CDN remain deferred. The personal portfolio was built and checked locally without public publishing. See [dogfood](campaign-dogfood.md), [performance](campaign-performance.md), and the [remaining queue](../remaining-closure-queue.md).
