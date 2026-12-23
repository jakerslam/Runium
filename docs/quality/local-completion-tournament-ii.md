# Local completion Tournament II

## Decision

Continue deferral for public model completion. No candidate meets a useful inline completion threshold. Keep deterministic CodeMirror completion as the default. The existing `VITE_LOCAL_COMPLETION_EXPERIMENT=true` development build offers private manual activation, explicit downloads, optional automatic suggestions, removal and local session counts. No telemetry is sent.

## Measurements

Real Chromium WASM inference, pinned INT8 artifacts, 128-token context, eight generated tokens, 104 synthetic contexts across JavaScript, TypeScript, JSX, HTML, CSS and Python. The corpus includes 24 previous cases and 80 generated variations. Variations share templates and are not independent samples. Timing covers worker tokenization and generation and excludes editor debounce, browser round trips and cold download. RSS sums browser process resident memory and can double count shared pages.

| Model | Download approx. | Load ms | p50 / p95 ms | Peak RSS GB | Exact text | Expected prefix | Syntax valid / checked | Mean correction chars |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tiny StarCoder Python | 387 MB | 15,436 | 307 / 370 | 2.60 | 12/104 | 40/104 | 35/88 | 15.1 |
| SmolLM2 | 140 MB | 5,050 | 282 / 333 | 1.97 | 2/104 | 22/104 | 22/88 | 17.1 |
| Qwen2.5 Coder 0.5B | 507 MB | 26,400 | 1,040 / 1,235 | 2.94 | 0/104 | 16/104 | 19/88 | 17.4 |

Expected prefix permits trailing incorrect text. Exact text and edit distance are proxies for correction effort, not proof of semantic equivalence. Syntax checks cover parseable TypeScript, JavaScript, CSS and Python cases; HTML and invalid baselines are excluded. The earlier editor dogfood found all displayed suggestions needed correction. There is no human acceptance study yet.

The actual CodeMirror language completion baseline found the expected first token among the available labels on 66/104 cases. This measures symbol availability, not complete generated expressions, and is not directly comparable with model exact matches. Existing deterministic suggestions retain priority.

Qwen's 12-case sample at 64, 256 and 512 tokens had p50 1,011, 1,000 and 990 ms respectively, with one expected-prefix match each. Sample size is small and variation dominates. The editor adds a 650 ms automatic debounce and suppresses late results. Manual requests avoid the debounce. A Chromium WebGPU probe exposed the API but returned no adapter. GPU inference, GPU memory, battery and thermal behavior remain unmeasured.

## Acquisition and engineering

[CodeParrot Small](https://huggingface.co/codeparrot/codeparrot-small) is a 110M Apache-2.0 Python model. No maintained browser ONNX artifact was selected. [Wisp Coder](https://huggingface.co/philipjohnbasile/wisp-coder-110m) is a 110M Apache-2.0 FIM candidate with limited independent runtime evidence. Neither was converted or benchmarked. [CodeGen Multi](https://huggingface.co/Salesforce/codegen-350M-multi) is BSD-3-Clause and the prior community FP32 artifact was about 1.43 GB. Conversion and quantization would require validation. The [Qwen base model](https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B) is Apache-2.0 and the [pinned ONNX conversion](https://huggingface.co/onnx-community/Qwen2.5-Coder-0.5B-ONNX) provides a 502.9 MB INT8 weight file plus tokenizer and configuration. Its actual results did not justify the extra cost.

The worker uses deterministic decoding and model-specific FIM markers when a suffix exists. Bounded nearby context preserves the cursor and suffix. The editor suppresses chat wrappers, repeated lines and stale results, and keeps deterministic completions first. These checks do not repair source or guarantee correctness. A more elaborate parser-based context selector and KV cache were deferred because quality remained poor. Warmup occurs after explicit activation. Worker resources are released after idle time.

## Reproduce

Start `pnpm exec vite --config vite.benchmark.config.ts --host 127.0.0.1 --port 5214`. Install Chromium with Playwright. Model downloads are large and require explicit operator approval.

```sh
export RUNIUM_BENCH_URL=http://127.0.0.1:5214/benchmarks/local-completion/index.html
export RUNIUM_BENCH_TOURNAMENT_II=1
node scripts/benchmark-local-completion.mjs starcoder wasm 128 8 q8
node scripts/benchmark-local-completion.mjs smol wasm 128 8 q8
node scripts/benchmark-local-completion.mjs qwen wasm 128 8 q8
node scripts/benchmark-deterministic-completion.mjs
node scripts/score-completion-tournament-ii.mjs
```

Set `RUNIUM_BENCH_SAMPLE=12` for a spread sample and vary the context budget. Raw outputs and scores are in `benchmarks/local-completion/results`. Session counters are opt-in and include shown, accepted, dismissed, accepted characters, latency and quick undo. They stay in memory and reset when disabled or the tab closes.
