# Code Mode tournament

## Method

Two opt-in Playwright harnesses exercise actual Runium workspace services in Chromium. The deterministic harness compares serial calls, parallel calls and a worker plan using the same operations. It reads bounded local Git working trees without modifying them. Git branch, status and history are captured snapshots. TypeScript semantic queries use the existing language service. The model harness uses the local Ollama API at 127.0.0.1:11434, temperature zero, a six-round cap and a 16-call budget. Each task is scored against values obtained from the authoritative workspace services. The sequential condition accepts one tool call per turn, the parallel condition permits batches, and the Code Mode condition exposes one plan tool. No paid inference was used.

Run the deterministic experiment with `RUNIUM_CODE_MODE_CORPUS` set to a JSON map of project names to local repository paths. Set `RUNIUM_CODE_MODE_OUTPUT` to save results. Run `e2e/code-mode-tournament.spec.ts` with one Playwright worker. The model experiment uses `RUNIUM_CODE_MODE_LOCAL_MODELS` as a comma-separated list of already installed local model names and optional `RUNIUM_CODE_MODE_ROOT` and `RUNIUM_CODE_MODE_OUTPUT`. Run `e2e/code-mode-model-tournament.spec.ts` with one worker. These experiments are skipped in ordinary CI.

## Evidence

The checked-in [deterministic results](../../benchmarks/code-mode-deterministic.json) cover Runium (100 files), PsychMap (45), Namespace Analyzer (33) and Market Demand Analyzer (17). Ten tasks ran on each TypeScript corpus and three on the Python corpus. Seven Python tasks were skipped because they require the TypeScript semantic service. Other requested repositories were unavailable locally. All 33 executed task comparisons matched across modes. This establishes equivalence to the sequential plan, which is not an independent correctness oracle. Separate integration tests assert authorization and actual service results.

Median elapsed milliseconds by corpus, in sequential / parallel / code order, were 30.6 / 17.9 / 31.7, 34.4 / 11.2 / 30.2, 37.3 / 13.5 / 28.0 and 1.0 / 0.8 / 16.1. These are single runs in fixed order. Cache warming, browser startup and worker overhead affect the results. They do not establish a general speedup.

The [local model results](../../benchmarks/code-mode-local-models.json) cover locate, architecture and readiness tasks on a bounded Runium source subset. Totals across three tasks are shown below. Input and output tokens come from Ollama counters, and elapsed times include inference and tool execution.

| Model | Mode | Correct | Rounds | Input tokens | Output tokens | Seconds |
| --- | --- | --- | --- | --- | --- | --- |
| qwen3.5:4b | Sequential | 3/3 | 8 | 11814 | 185 | 28.5 |
| qwen3.5:4b | Parallel | 3/3 | 11 | 17457 | 541 | 64.0 |
| qwen3.5:4b | Code Mode | 1/3 | 12 | 7872 | 820 | 55.2 |
| qwen2.5:0.5b | Sequential | 0/3 | 18 | 15931 | 1120 | 23.1 |
| qwen2.5:0.5b | Parallel | 0/3 | 18 | 16347 | 656 | 13.5 |
| qwen2.5:0.5b | Code Mode | 0/3 | 18 | 7835 | 624 | 11.9 |

The smaller model did not reliably complete even direct calls. The 4B model saved input tokens with Code Mode but produced more output and failed two tasks. The experiment is small, uses fixed ordering and a bounded prompt, and has no repeated trials. Local inference has no per-token provider charge. Energy and hardware cost were not measured. Hosted models, real external client inference and paid provider costs were not evaluated.

## Security and release checks

The sandbox tests cover network and storage denial, infinite-loop termination, cancellation, output and concurrency limits, message spoofing and revoked authorization. Integration tests exercise existing workspace reads, invalid schemas, protected paths and mutation denial. MCP tests cover schema-bound trust and revocation. The protocol test pairs a temporary local companion with an actual MCP SDK client and invokes the opt-in tool. Vibe integration is covered with a deterministic provider response. Actual Codex, Claude, Cursor and Antigravity client inference was not verified. External client configuration and paid inference require owner approval.

A production bundle smoke test exercised the sandbox. Code Mode adds lazy chunks and an explicit validation dependency, so it has some download and maintenance cost. Browser memory is not hard limited, and secret filtering cannot recognize arbitrary secrets. Run ordinary regression suites and production checks for release evidence.

## Recommendation

Experimental only. Retain the opt-in read-only path and ordinary tools as the default. Prioritize repeated trials with stronger models, independent task oracles and larger representative repositories before selective adoption. Measure cold and warm performance separately. Do not enable mutation or native capabilities without a separate authorization and isolation review.
