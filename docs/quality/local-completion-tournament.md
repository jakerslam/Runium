# Browser-local completion tournament

## Decision

**C — Keep the experiment disabled in releases.** No tested model consistently improves on deterministic editor completion. Tiny StarCoder INT8 met the warm latency target on short contexts on the tested machine, but often chose incorrect values or duplicated text following the cursor. The longer-context trials also missed the target substantially. Existing CodeMirror language services, snippets and Emmet remain the default.

The reusable integration is available in a development build with `VITE_LOCAL_COMPLETION_EXPERIMENT=true`. No model is bundled or downloaded by default. There is no recommendation to enable it in production yet.

## Candidate inventory

| Candidate | Evidence and disposition |
| --- | --- |
| [CodeParrot Small](https://huggingface.co/codeparrot/codeparrot-small), 110M | Code-trained, Apache 2.0. No suitable maintained browser ONNX artifact found in the search. Conversion would require additional validation. Not benchmarked. |
| [SmolLM2 base](https://huggingface.co/HuggingFaceTB/SmolLM2-135M), 135M | General-purpose base, Apache 2.0. [ONNX artifacts](https://huggingface.co/onnx-community/SmolLM2-135M-ONNX), no native FIM. Tested as a control. |
| [Tiny StarCoder Python](https://huggingface.co/bigcode/tiny_starcoder_py), 164M | Code-trained FIM, BigCode OpenRAIL-M license with use restrictions. [ONNX artifacts](https://huggingface.co/onnx-community/tiny_starcoder_py-ONNX). Tested across languages. Python specialization limits general web usefulness. |
| [CodeGen Multi](https://huggingface.co/Salesforce/codegen-350M-multi), 350M | BSD-3-Clause upstream, no native FIM. Investigated after Tier 1 failed. The [community FP32 conversion](https://huggingface.co/SirWaffle/codegen-350M-multi-onnx) is about 1.43 GB. No validated lightweight browser artifact selected, so no performance or quality claim is made. |
| [Wisp Coder](https://huggingface.co/philipjohnbasile/wisp-coder-110m), 110M | Recent code/FIM candidate with limited independent evidence. No browser ONNX artifact found. Not benchmarked. |

No model above 500M was installed. A larger model would increase download and memory costs and needs separate owner approval. The selected community artifacts are pinned to exact revisions in `src/runtime/localCompletionProtocol.ts`. License terms must be reviewed before any public rollout, particularly OpenRAIL-M restrictions.

## Runtime and acquisition

Transformers.js 4.3.2 supplies tokenization, model loading and generation over ONNX Runtime Web. The dedicated worker uses one WASM CPU thread by default, avoiding a cross-origin isolation requirement. WebGPU is optional and requires a real adapter. The tested Chromium exposed WebGPU but returned no adapter. The runtime and its WASM assets are lazy-loaded; model weights are acquired from Hugging Face only after approval. Existing ONNX artifacts avoid a conversion pipeline for the tested candidates. No model conversion or server inference is required.

Model revisions

- Tiny StarCoder: `9ae1629f0d52e8e9a54b89a748cab0b749e3c54c`
- SmolLM2: `d0ae6834f1df45e0e95b5fdae95e536f9ca7cd3f`

## Artifact sizes

Sizes below are decimal MB from the pinned Hugging Face artifact metadata. These are artifact bytes, excluding HTTP overhead, runtime assets and browser storage overhead.

| Model | INT4 | INT8 | FP16 |
| --- | ---: | ---: | ---: |
| Tiny StarCoder ONNX weights | 319.3 | 383.2 | 395.7 |
| SmolLM2 ONNX weights including external data | 182.1 | 138.0 | 270.3 |

Tiny StarCoder also has approximately 3.5 MB of tokenizer data. SmolLM2's INT4 external data is unexpectedly larger than INT8 in this artifact revision. The settings show rounded estimates for INT8 weights and associated files. FP16 is an artifact inventory comparison only. No compatible GPU adapter was available to measure FP16 execution. The INT4 and INT8 measurements below use the actual ONNX files.

## Measurements

Apple Silicon macOS, headless Chromium 161.0.8219.4, WASM, 256-token budget, 24 synthetic prefix/FIM tasks. Times are worker generation only, excluding initialization and editor debounce. Peak RSS is the sum of Chromium process RSS sampled once per second and can double-count shared pages. It is not model-only memory. Runs share a persistent browser cache, so load times include a mixture of cached and initial loads.

| Model | Format | New tokens | Load ms | p50 ms | p95 ms | Peak RSS GB | Valid syntax / checked |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tiny StarCoder | INT4 | 8 | 1,751 | 1,529 | 1,779 | 2.71 | 7/18 |
| Tiny StarCoder | INT8 | 8 | 10,180 | 268 | 338 | 2.22 | 5/18 |
| SmolLM2 | INT4 | 8 | 1,250 | 1,123 | 1,286 | 1.40 | 5/18 |
| SmolLM2 | INT8 | 8 | 4,442 | 269 | 303 | 1.11 | 6/18 |

Earlier 24-token INT4 runs took p50/p95 4,370/5,924 ms for StarCoder and 3,295/3,795 ms for SmolLM2. Longer output is unsuitable for automatic inline use on this device. The reported syntax check uses TypeScript, PostCSS and Python compilation without executing generated code. Six tasks are excluded from the syntax denominator where the baseline or language has no usable check.

For StarCoder INT8, three long-context tasks with synthetic padding produced the following timings. This is a small stress sample, and its p95 is especially noisy.

| Budget | p50 ms | p95 ms |
| ---: | ---: | ---: |
| 128 | 1,219 | 1,529 |
| 256 | 2,870 | 4,059 |
| 512 | 3,689 | 5,277 |
| 1,024 | 7,305 | 8,561 |

The experiment defaults to 256 tokens for nearby context. Long inputs can exceed the target even at that budget. Automatic results arriving after 1.5 seconds are suppressed. Warm model timings do not include the 650 ms automatic debounce or first-load cost.

## Quality and baseline

The corpus covers JavaScript, TypeScript, React, HTML, CSS and Python, including functions, events, imports, loops, conditions and suffixes. Raw suggestions and timing are recorded in `benchmarks/local-completion/results/`. The expected-prefix match metric is permissive and cannot establish usefulness. For example, StarCoder suggested `item)` for a reducer needing `sum + item.price`, and suggested `user.name);\n}` when the closing delimiters already existed. SmolLM2 often continued with unrelated code. Identifier overlap and repeated-line flags are recorded per task. A prefix match can still fail syntax or require correction.

The existing deterministic TypeScript completion was checked separately through the visible editor in the browser suite. It supplies known symbols without downloading a model. The benchmark is not a statistical measure of human acceptance or a controlled typing-latency study. A human acceptance study remains necessary before enabling automatic suggestions.

## Integration and privacy

Both editor modes share one lazy worker and a bounded nearby context. Local suggestions are uncommitted ghost text. Tab accepts, Escape dismisses and Ctrl+Alt+Space or Cmd+Option+Space requests a suggestion. Deterministic completion takes precedence. Edits, selection changes, focus loss and editor disposal invalidate pending results. The document object and cursor are checked again before rendering or insertion. Idle workers are released after two minutes.

The worker receives only nearby text and has no access to Git credentials or provider keys. Model acquisition requests contain artifact identifiers and revisions, never project source. Inference runs in browser memory and never calls an external inference service. Generated text is never executed automatically. No source telemetry is added. Model files are cached in a named browser cache, with removal, quota checks and version-pinned lookup. Browser cache eviction may require another approved download. Offline inference was verified after initialization with the browser network disabled. Offline cold application startup depends on the host's application caching and is not guaranteed.

## Browser and hardware scope

Real inference was tested on Apple Silicon Chromium using CPU WASM. WebGPU adapter absence was detected. Safari, Firefox, Intel machines and low-memory devices were not available for actual model inference. The worker requires browser storage and worker support and reports failures without disabling normal editing. Mobile is outside this experiment's support scope.

## Reproduction

Start `npx vite --config vite.benchmark.config.ts --host 127.0.0.1 --port 5213` and install Chromium with `npx playwright install chromium`. Then run

```sh
node scripts/benchmark-local-completion.mjs starcoder wasm 256 8 q8
node scripts/benchmark-local-completion.mjs smol wasm 256 8 q8
node scripts/benchmark-local-completion.mjs starcoder wasm 256 8 q4
RUNIUM_BENCH_CASE_LIMIT=3 RUNIUM_BENCH_LONG_CONTEXT=1 node scripts/benchmark-local-completion.mjs starcoder wasm 1024 8 q8
VITE_LOCAL_COMPLETION_EXPERIMENT=true npm run build
npm run preview -- --host 127.0.0.1 --port 5213
node scripts/dogfood-local-completion.mjs
```

The benchmark downloads public model files to its persistent browser profile. Set `RUNIUM_BENCH_PROFILE` to change the profile. The dogfood script uses the same profile and an experimental production build. Run `npm test`, `npm run typecheck` and `npm run test:browser` for regression coverage.

## Editor dogfood

The production build with the experiment enabled was exercised in Chromium with both real INT8 models. The scripts edited a web reducer and event handler, CSS, a React component and a Python function through the visible editor. Each model's recorded suggestions, elapsed times and simulated accept/dismiss decisions are in `editor-dogfood-starcoder.json` and `editor-dogfood-smol.json`.

Both models needed correction on all five displayed suggestions. StarCoder proposed `0)` for the reducer and `100 * name + 2` for the Python greeting. SmolLM2 proposed ` flex;` for a requested grid declaration and unrelated markup for the React return. Two suggestions per model were accepted for inspection, inserting 16 characters with StarCoder and 7 with SmolLM2. These are scripted decisions, and all accepted text required correction against the task intent. The event-handler trial initially produced no ghost because the cursor was on an indented blank line. The trigger now permits nearby preceding code on such lines. The final trials suggested an incomplete conditional and an unrelated console log, respectively, and both were dismissed. Preview compiler errors in the reports came from intentionally incomplete editor inputs.

The tests did not measure human typing feel or acceptance rates. The observed manual request times include browser interaction overhead and cached initialization where applicable. A controlled typing study and broader hardware coverage remain open.
