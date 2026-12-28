# Daily driver readiness

## Release assessment

Private beta readiness remains **conditional**. The changes here improve worker synchronization, search, connection review and native process cleanup. Live hosted-provider and external-client compatibility remains unverified. Independent onboarding and repository administration remain owner-controlled. Native execution remains disabled in production.

## Outstanding-work register

| Requirement | Status | Evidence or next boundary |
| --- | --- | --- |
| Project metadata before bodies | Supported subset | Studio opens large projects from metadata and loads the selected file on demand. See [hydration behavior and limits](lazy-project-hydration.md). |
| Per-file lazy hydration and bounded content cache | Supported subset | Projects with 200 or more files load bodies on demand. Project-wide operations still hydrate full source. See [hydration behavior](lazy-project-hydration.md). |
| Agent access to lazy projects | Supported subset | Agent requests use a detached full-source snapshot and retain unopened files in their lazy editor state. Approved edits preserve unchanged unloaded bodies. Revision and permission changes during loading are rejected. Reads still materialize full source. |
| Incremental persistence and migration | Existing supported subset | Canonical records and separate file bodies remain compatible. Existing conflict protection is retained. Catalog reads no longer rely on a stale localStorage index. |
| Language synchronization | Verified subset | Worker receives initial files followed by changed files, removals and ordering changes. Repeated queries reuse the language service snapshot. Export-name parsing is cached by content. Full initial synchronization still loads source. |
| Search | Verified subset | Literal search runs in a cancellable worker with incremental file transfers; results return file IDs. Regex remains time-limited. Cached per-file matches are invalidated on edits. |
| Explorer and binary assets | Existing supported subset | Existing pagination and binary handling remain in place. No new virtualization or binary storage migration was introduced. |
| Secure connections and provider handling | Supported subset | [Connection review and external prerequisites](daily-driver-connectivity.md). Local Codex with Ollama was exercised in an isolated profile. Hosted providers and OAuth registration remain unverified. |
| Incoming MCP | Verified read-only subset | [Live DeepWiki verification](live-incoming-mcp.md) covers browser connection, discovery, approval, error recovery and disconnect. The public service needs no credentials and offers no writes. Authenticated write-capable services remain unverified. |
| Native runtime | Supported experimental subset | [Security readiness](../native-runtime/security-readiness.md) and [verification](../native-runtime/verification.md). Trusted macOS replay passed; shutdown now revokes in-flight starts and drains processes. Isolated npm configuration is covered by a real offline install. Production gate stays closed. |
| Self development | Supported subset | [Dogfood evidence](daily-driver-dogfood.md) and [UI checkpoints](evidence/daily-driver/). Full tracked source import, edit and reload were exercised. |
| Agent tool comparison | Supported subset | [Local Codex/Ollama sample](../../benchmarks/daily-driver/results/codex-ollama-sample.json) covers references and diagnostic repair across four configurations. One trial per configuration does not establish model superiority. |
| Production verification | Verified at `2c94125` | Vercel reports [production](https://runium.vercel.app/) ready at `2c94125dddfb7c74cd6ad76a9752ca24331beed4`. Public import, edit, preview, autosave, reload and ZIP export passed in 11 clicks. Workspace views, connection dialog and JSON provider catalog passed. Full Git clone of Runium still exceeds the hosted gateway limit. |
| Independent onboarding | External | Use the existing beta guide with a fresh local project and optional model setup. No independent feedback was collected. |
| Branch protection | Owner decision | The main protection endpoint returned 404 and branch rules were empty during this audit. [Recommended settings and release compatibility](repository-protection.md) remain pending owner approval. |

## Measurements

### Workspace view readiness

`RUNIUM_DOGFOOD_URL=https://runium.vercel.app/ node scripts/measure-view-readiness.mjs`
creates a disposable browser project and measures each view switch through
visible editor or composer readiness. The [production sample](../../benchmarks/daily-driver/view-readiness-production.json)
contains eight rounds and no page errors. The first Vibe Code entry took
336 ms, with a 32 ms warm median and 46 ms warm p95. The first Simple Dev
sample includes initial workspace loading. These timings include Playwright
interaction and assertion overhead. They do not measure input latency or
prove readiness for large projects. Vercel reported production commit
`22f4ff1fd4a76f9e36e10e7ebf49be259b1df6cb` when checked after the run.

Vibe Code now begins loading its workspace module when its selector receives
keyboard focus or pointer entry. The view remains closed until activation.
The [local production-build experiment](../../benchmarks/daily-driver/vibe-intent-local.json)
used Chromium with 150 ms network latency and 250,000 bytes/s download speed.
Three immediate entries took 409–453 ms, compared with 329–393 ms after focus
and completion of the module response. The latter excludes the time spent
waiting before activation. Local unthrottled samples did not show a clear
improvement. This measures one first entry per fresh browser context.
Run `RUNIUM_DOGFOOD_URL=http://127.0.0.1:5298/ node scripts/measure-vibe-intent.mjs`
against a local production preview to repeat the experiment.

### Local external-client comparison

The [extended local benchmark](../../benchmarks/daily-driver/results/codex-ollama-extended.json)
attempted subsystem, multi-file, rename, validation, recovery and impact tasks
with both model sizes and both tool configurations. It contains 24 attempts,
including two setup failures. A separate multi-file rerun is recorded in the
same file. Several editing tasks timed out or failed their behavior checks.
The source-path checks for read-only tasks require manual review. These results
do not establish a tool advantage. Browser test support does not cover arbitrary
Node test execution, and hosted API cost was not measured. Reproduce with
`RUNIUM_BENCH_LOCAL_OLLAMA=1`, the model and URL variables below, and
`RUNIUM_BENCH_CASES=subsystem,multi-file,rename,validation,recovery,impact`.
Use `RUNIUM_BENCH_RESULT_FILE` to preserve prior results.

Claude Code 2.1.173 also connected with local Ollama and retrieved workspace identity and file listings after an explicit read-only grant. The [replay output](../../benchmarks/daily-driver/results/claude-code-local.json) includes the initial approval errors and successful retries. This verifies the local read-only path, with an isolated client configuration.

The [Claude review replay](../../benchmarks/daily-driver/results/claude-code-review.json) used local `gemma4:12b` to propose a file, inspect and approve it in Runium, apply it and verify its listing. Antigravity 1.6.1 initialized ACP in an isolated profile but required authentication before session creation. Cursor was not installed.

The [Codex review replay](../../benchmarks/daily-driver/results/codex-review-local.json) completed proposal, explicit approval, application and file-list verification with local `gemma4:12b`. This used a disposable workspace and no hosted model calls.

Codex CLI 0.180.0-alpha.5.1 connected to the local companion using an isolated Codex home and an explicitly paired disposable browser workspace. The local Ollama models were `qwen3.5:4b` and `qwen2.5:0.5b`. The [sample](../../benchmarks/daily-driver/results/codex-ollama-sample.json) compares basic tools and Runium MCP for reference lookup and diagnostic repair, one trial each. Both 4B reference runs returned the expected paths, with 78 s and 93 s elapsed respectively. The MCP diagnostic run timed out at 180 s. Neither smaller-model configuration passed either task. Reference checks only test path presence, and the sample cannot establish comparative superiority. Hosted cost was not measured.

To reproduce with an already installed local model and a running development server, set `RUNIUM_BENCH_LOCAL_OLLAMA=1`, `RUNIUM_BENCH_LARGE_MODEL`, `RUNIUM_BENCH_SMALL_MODEL`, and `RUNIUM_BENCH_URL` before running `node scripts/benchmark-agent-tools.mjs`. Set `RUNIUM_BENCH_CASES=references,diagnostic` for this sample. The runner uses a temporary Codex home and pairs each trial separately. Set `RUNIUM_BENCH_RESULT_FILE` to keep results separate from the default output. Full trials can take several minutes per configuration.

The local MCP protocol replay also passed with a 206-file ZIP imported through Pro Dev, saved and reopened. The SDK read an unopened file and exercised approval, edits, revocation and development tools. Run `RUNIUM_MCP_LARGE_PROJECT=1 RUNIUM_TEST_URL=http://127.0.0.1:5173/workspace node scripts/verify-local-mcp.mjs` against a running local server. This verifies the local companion protocol with an SDK client, and does not establish compatibility with a hosted provider or an external coding agent.

The [lazy hydration interaction replay](lazy-project-hydration.md#interaction-measurements) measured 1,324 ms Explorer startup, 411 ms file opening and 751 ms edit/save for 10,000 files. These are single synthetic local samples. PR #206 deployed the changes to Vercel and the live large-project replay passed.

Run `node scripts/measure-daily-driver-sync.mjs` with Node 24. The [recorded measurements](../../benchmarks/daily-driver/sync-search.json) use synthetic source strings and in-process calculations. At 10,000 files the initial serialized delta was 11,904,486 bytes and a single-file change was 1,182 bytes. First literal search took 160.87 ms and the search after one edit took 10.11 ms. These are a single local sample, and exclude browser transport, rendering, IndexedDB and real repository workloads. The prior [storage matrix](../../benchmarks/finalization-storage/) remains the end-to-end baseline. Do not interpret the synthetic timings as UI latency.

## Validation and release

The current tracked revision `2c94125dddfb7c74cd6ad76a9752ca24331beed4`
passed the opt-in [full-session replay](../../benchmarks/daily-driver/full-session-resume.json)
locally in 58.0 seconds through restore, with 70 instrumented actions.
[Import](evidence/daily-driver/resume-2c94125/01-import-and-navigation.png) and
[restoration](evidence/daily-driver/resume-2c94125/03-restored.png) are captured.
The replay uses the complete tracked archive and a verification comment. It
does not run a remote push, hosted inference, or the full application build.
The [public import replay](../../scripts/dogfood-github-public.mjs) was updated
for the new home navigation and passed against Vercel. The
[production verifier](../../scripts/verify-production-finalization.mjs) also
checked the connection dialog and provider catalog response shape. A catalog
response does not establish live model inference.

PR [#240](https://github.com/jakerslam/Runium/pull/240) passed browser,
unit, package, security and Vercel preview checks. The [main release
workflow](https://github.com/jakerslam/Runium/actions/runs/52157502934)
also passed. The initial preview was rate-limited; the later preview and
production deployment completed. `node scripts/dogfood-github-public.mjs`
now uses the current import and autosave controls. Its isolated production
replay passed after merge in 5,271 ms, including 3,027 ms through import.
These timings are one local sample. Oversized Git transfers still require
the source ZIP or an authorized local Git workflow.

The unit suite passed 541 tests with one skipped. The build, source-size ratchet, health checks and native tests passed. PR #201 CI passed the full browser suite. The local full browser run had one Tailwind timing failure, which passed three focused replays. The browser navigation/search regressions passed against both development and production builds. The full repository UI replay is opt-in through `RUNIUM_DAILY_DRIVER=1`. Its recorded checkpoints include 20 instrumented actions and 51.6 seconds through restore. See the linked dogfood report for the environment and limits.

PR [#201](https://github.com/jakerslam/Runium/pull/201) merged as `f1f469453975b876b28c932c9986a7b4951e511a`. Its [CI run](https://github.com/jakerslam/Runium/actions/runs/52027896871) passed and its [Vercel deployment](https://vercel.com/jakerslam-3033/runium/AqpsCrSQhUEiWU73T9CxdF3wEjgy) completed. The follow-up [#203](https://github.com/jakerslam/Runium/pull/203) merged as `120e55ed42c3c5f5d71527bd2a4285ef99fd4005`. Its [main release workflow](https://github.com/jakerslam/Runium/actions/runs/52036467601) passed, including browser, package and semantic-release jobs. Vercel deployed the [v0.14.0 release](https://vercel.com/jakerslam-3033/runium/3k7HAc3VeNJFcumEgNVQmJ1JG8qc). Production search passed on v0.14.0, and the preceding merge deployment passed the full tracked-source import, edit and restore replay, all development views, preview and connection-interface checks. GitHub Pages is a separate deployment. Record the deployment identity and repeat project creation, import, editing, preview, persistence and connection-interface checks against the deployed release. Keep provider inference, OAuth and external-client checks open until authorized credentials and clients are available.

## First session

Open Runium, import a repository into a disposable project, open a source file in Pro Dev and edit it. Run the supported preview and reload to check persistence. Vibe Code can be configured with an available provider when desired. Review permissions before connecting an agent, and use Feedback to report a problem. Native execution is experimental and is unavailable in production.
