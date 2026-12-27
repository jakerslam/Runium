# Local development finalization

> Historical v0.11 assessment. Later storage, Git, connection and daily-driver
> work supersedes its limits and pending release statements. See the
> [formal closure](local-development-finalization-closure.md) for current scope.

Baseline: main `c86cf12568197e36ec4a2d2b8e0a6afb5a4a5b72` / v0.11.0.
This campaign preserves the existing three views and local execution gates.
The release decision is scoped to the evidence below.

| Deliverable | Status and evidence |
|---|---|
| Outstanding work | [Workspace blockers](workspace-replacement-blockers.md) separates fixes, external dependencies and deferred boundaries. |
| Local parity | Complete for the corrected JS configuration, credential filtering, atomic cleanup and editor state cases; see focused tests and the existing [parity report](../parity/local-parity-closure.md). |
| Professional editor | Existing TypeScript worker provides completion, hover, signatures, definitions, references, rename, symbols and fixes. Added jsconfig support and session symbol/last-edit history. Other languages have varying syntax or diagnostic support, not full semantic servers. |
| Git | Existing browser Git supports local history, branch and revision operations and reviewed conflict resolution. Protocol tests use actual local Git objects and a bare remote; GitHub transport tests without credentials are fixtures. Native CLI, line blame and hunk staging remain outside the supported subset. |
| Debugging and tests | Browser JS stepping and browser test discovery/results use existing execution services and acceptance coverage. Native DAP/LSP and arbitrary test runners are gated or absent. |
| Storage | [Measured synthetic workloads](../../benchmarks/workspace-storage-finalization.json): 100 and 500 files imported, saved, edited and reopened; larger targets rejected. Heap samples are not peak memory. No UI latency or cancellation measurement in that benchmark. |
| Repository dogfood | [Tracked-file replay](../../benchmarks/workspace-repository-finalization.json) imported, edited and reopened PsychMap, Namespace Analyzer, Market Demand Analyzer and Quark-LM. Runium and Lycium exceeded limits. HexLand is not present as a local checkout in this run; [prior bounded replay](workspace-integration-siege.md) is not full compatibility. |
| Live agents | See live verification below. Hosted providers require authorized credentials; fixture tests do not establish hosted readiness. |
| Native security | [Security readiness](../native-runtime/security-readiness.md): production activation remains closed. Native replay reached install but registry access was disabled; the earlier trusted full-stack run is documented separately. |
| Runtime portability | [Cloud assessment](../architecture/cloud-runtime-readiness.md) identifies common contracts and remaining UI coupling. No remote compute or universal adapter exists. |
| Visual evidence | [Light and dark captures](evidence/finalization/) cover home, library, settings, integrations, coordination, three views and project menu at 1440×900. Capture using `node scripts/capture-finalization.mjs` against a local server. |
| Performance | [Interaction measurements](../../benchmarks/workspace-interactions-finalization.json) and [workspace integration](workspace-integration-siege.md) record view transitions and session resources. The 50-switch stress run measured p50 178 ms and p95 613 ms; the p95 misses the 250 ms target. Timings include automation and concurrent load. Panel docking p95 was 599 ms; this is not a frame-rate measurement. |
| Replacement blockers | [Register](workspace-replacement-blockers.md) remains open for large workspaces, native execution and hosted providers. |
| Repository protection | [Recommended settings](repository-protection.md) prepared; owner administration access is required to verify and apply. |
| Production | [Vercel evidence](../../benchmarks/production-finalization.json): deployment for baseline c86cf125 reported READY. An isolated browser verified the public home and workspace (HTTP 200), Simple/Pro/Vibe selection, HTML preview, local edit after reload, and GET /api/vibe provider catalog (HTTP 200). This does not verify hosted inference. |
| Private beta | Conditional for supported browser workflows only. Use the [reviewer guide](../getting-started/private-beta.md). Native production and complete repository compatibility are not ready. Independent developer feedback is still needed. |
| Release | Release workflow chains tests, browser acceptance, build and package before publication. Integration and subsequent release status are recorded below. |

## Live provider replay

The local Ollama endpoint exposed qwen3.5:4b, qwen2.5:0.5b and gemma4:12b.
The opt-in replay paired the local bridge and received a response from
qwen3.5:4b. The reviewed HTML edit was applied to an isolated browser project.
A bounded Runium TSX source request failed validation: the replacement text
must occur exactly once. Model output remains variable. Hosted provider
credentials were unavailable; no hosted inference was attempted.

## Verification boundaries

The browser suite measures some interaction targets under automation; it does
not isolate control feedback, typing, search, panel activation, resizing,
terminal throughput or build duration on representative hardware. Peak memory,
import cancellation and full-repository execution remain unmeasured. These are
open measurement gaps, not evidence of meeting the targets.

The GitHub end-to-end test requires an explicitly scoped credential and a
disposable remote branch. No such credential was supplied for this run.
The local protocol test uses a real bare Git remote; it does not verify a
hosted push. Browser source imports do not execute repository scripts.

## Runium through Runium

1. A full tracked Runium source archive exceeds the import limit. A bounded
   source file was imported into an isolated workspace instead.
2. The local bridge connected to Ollama and returned a response with the file
   attached. The source edit failed exact-match validation. A separate HTML
   example produced a reviewable proposal that was accepted in the browser.
3. Editor, diagnostics, preview, local Git and browser tests were exercised
   separately by the acceptance suite. The production alias also passed an
   isolated edit, preview and reload check.
4. The actual product changes, full build, release validation, Git commit and
   GitHub publication required external development tools. Runium could not
   complete the full self-development cycle from the intact repository.

## Configuration boundaries

The browser worker reads root tsconfig.json or, when absent, jsconfig.json.
It supports project-local inherited configuration, path mappings, JSX options
and project declaration files. It does not perform a full TypeScript solution
build of project references or install arbitrary native package typings.
Unavailable external modules can use browser fallback declarations; those
are not proof that a native dependency is installed.

## Local validation

- Unit suite: 512 passed across 120 files.
- Browser suite: 246 passed, 15 skipped; two additional navigation history
  tests passed, including cross-file definition navigation.
- Companion setup: 6 passed. Engineering health and the source size ratchet
  passed. The production build and ZIP integrity check passed. Four focused
  production browser tests passed for continuity and navigation. Hosted
  release status requires the release workflow after merge.
- Native security tests ran with the unit suite. The separate native fixture
  replay failed at package installation because registry access was disabled.
