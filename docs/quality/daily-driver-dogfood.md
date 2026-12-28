# Daily-driver dogfood

## Runium source replay

The opt-in [browser replay](../../e2e/vibe-daily-driver.spec.ts) archives the complete tracked revision without changing the checkout. It creates a disposable web project, imports the archive through Explorer, accepts the compatibility warning and resolves conflicts, opens a source file with Quick Open, adds a verification comment, reloads and checks the comment. Browser storage is isolated by Playwright. No provider or remote Git operations are performed by this replay.

Run with `RUNIUM_DAILY_DRIVER=1 pnpm exec playwright test e2e/vibe-daily-driver.spec.ts --workers=1`. Set `RUNIUM_DAILY_DRIVER_REVISION` to test another tracked revision. Use a distinct `--output` directory when running concurrently with other Playwright suites. Screenshots and timing are written to the test output.

The recorded [metrics](../../benchmarks/daily-driver/ui-replay.json) and [screenshots](evidence/daily-driver/) are from revision `5f0a17d86a52349489e91c98470c728bba43e2b7` on local Chromium. The replay passed in 52.5 seconds. Import and navigation took 29.6 seconds and 15 instrumented interactions, editing reached 36.7 seconds and 17 interactions, and restoration reached 51.6 seconds and 20 interactions. Counts include the test's explicit UI actions and helper actions, excluding navigation, screenshot capture and automatic waits. This measures a synthetic edit in the complete repository, with a tracked ZIP of 45.6 MB. It does not certify a meaningful production change or a complete self-hosted build.

## Self-development boundary

| Step | Evidence and execution boundary |
| --- | --- |
| Import and open tracked source | Runium UI, local ZIP. Import compatibility review and conflict resolution required. |
| Locate file | Runium Quick Open, verified. |
| Inspect architecture and symbols | Runium provides source and language tools. Architecture analysis for this full revision was not verified in this replay. |
| Edit and review | Runium source edit verified. The replay adds a verification comment, with no production behavior change. |
| Diagnostics and agent | Available through Pro Dev and authorized connections. Full-repository diagnostics and a live agent review remain unverified in this replay. |
| Tests, type check and build | Full repository requires Node and package tooling. Run these in an authorized companion or external terminal. Browser preview cannot host arbitrary Node services. |
| Preview and Git | Browser preview and Git UI are available for supported projects. Full Runium application preview, Git history, commit and remote push were not verified in this replay. Use an authorized Git workflow for publication. |
| Reopen and persistence | Runium reload verified the edited source. Remote repository state remains unverified. |

## Extended session and repository compatibility

The browser replay is a bounded import/edit/reload, not a sustained multi-hour development session. Existing [workbench navigation tests](../../e2e/pro-workbench-navigation.spec.ts), [MCP dogfood](mcp-development-dogfood-iii.md) and [workspace blockers](workspace-replacement-blockers.md) cover additional individual capabilities. Accumulated slowdown across all tools remains unmeasured.

An optional extended replay now opens the complete tracked repository, splits
the editor and repeats file navigation, project search, Git inspection and
Vibe/Pro view switching four times before checking the saved edit after reload.
The [metrics](../../benchmarks/daily-driver/full-session.json) record 70
instrumented actions in 31.6 seconds at revision
`9bccad8d585671c31a338f0f5f3e9383d1cf06ab`. The first cycle included
initialization. Later cycles took approximately 2.4 seconds each. See the
[final cycle](evidence/daily-driver/full-session-cycle-4.png).

Set `RUNIUM_DAILY_DRIVER=1 RUNIUM_DAILY_DRIVER_SESSION=1` when running the
same Playwright test. This is a short repeated session with isolated browser
storage. It does not measure multi-hour degradation or invoke a model or remote
Git operation. The separate sustained workbench test covers workflow execution,
semantic rename and terminal interactions on a smaller fixture.

The [repository UI evidence](../../benchmarks/workspace-repository-finalization.json) records imports and persisted edits for PsychMap, Namespace Analyzer, Market Demand Analyzer and Quark-LM. It does not establish semantic, build, test, runtime or Git compatibility. Runium's prior source-import rejection was retested with the complete tracked archive above. Lycium exceeded the earlier tested source-import limits. HexLand was unavailable in the recorded corpus and remains unverified. The [corpus metadata](../../benchmarks/local-repository-corpus.json) is historical and does not represent new execution results.

## Controlled agent comparison

The [benchmark runner](../../scripts/benchmark-agent-tools.mjs) uses the same source and task for basic terminal operations and the actual Runium MCP connection. The [cases](../../benchmarks/daily-driver/agent-cases.mjs) cover references, subsystem understanding, diagnostics, multi-file edits, rename, validation, recovery and dependency impact. Each trial uses a fresh browser context and temporary directory. Starting snapshots must match across configurations. Behavior checks run independently on the exported output with Node's permission mode. Read-only tasks use a path-presence heuristic that requires manual review.

Start the local development server and set `RUNIUM_BENCH_URL` to its origin. Authenticate the Codex CLI and set `RUNIUM_BENCH_LARGE_MODEL` and `RUNIUM_BENCH_SMALL_MODEL` to supported model IDs. Run `node scripts/benchmark-agent-tools.mjs`. Optional settings include `RUNIUM_BENCH_CASES`, `RUNIUM_BENCH_CONFIGS`, `RUNIUM_BENCH_TRIALS`, `RUNIUM_BENCH_TIMEOUT_MS` and `RUNIUM_BENCH_PORT`. Trials invoke the configured provider and may consume quota. Results are written incrementally to `benchmarks/daily-driver/results/agent-tools.json`.

The runner records CLI-reported tokens, calls, failures, elapsed time, forbidden tool use and independent correctness. API cost is unavailable without provider billing. Model settings beyond the selected model use CLI defaults. This small fixture is a controlled benchmark and cannot establish general superiority. Do not interpret a single trial as a statistically reliable comparison.

A [setup-only smoke](../../benchmarks/daily-driver/results/setup-smoke.json) passed project pairing, agent authorization and fixture setup for configuration B. No model calls were made in this smoke. Full model comparisons and cost measurements remain unverified. Set `RUNIUM_BENCH_SETUP_ONLY=1` to repeat setup without model calls.
