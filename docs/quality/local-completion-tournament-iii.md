# Local completion tournament III

The independent 24-case holdout covers JavaScript, TypeScript, HTML, CSS and Python. Runs used Chromium WASM, INT8, a 128-token budget and eight generated tokens. The previous 104-case corpus remains available through RUNIUM_BENCH_TOURNAMENT_II. Holdout cases are small synthetic examples and are not a human acceptance study.

| Model | Context | Expected prefix | Syntax valid | p50 / p95 ms | Peak summed RSS GB |
| --- | --- | ---: | ---: | ---: | ---: |
| qwen | declarations | 4/24 | 5/20 | 1365 / 1566 | 2.47 |
| qwen | nearby | 4/24 | 5/20 | 1288 / 1570 | 2.52 |
| starcoder | declarations | 1/24 | 12/20 | 263 / 471 | 2.36 |
| starcoder | expression | 1/24 | 12/20 | 305 / 572 | 2.62 |
| starcoder | nearby | 1/24 | 12/20 | 322 / 484 | 2.36 |

Expected prefix permits trailing text. Syntax checks exclude HTML and invalid baselines. RSS sums browser processes and can double count shared pages. The raw outputs are in benchmarks/local-completion/results. These timings exclude editor debounce and cold downloads. Context selection uses bounded line and declaration heuristics, with no semantic type guarantees.

## Autopsy

The browser tokenizer matched the official Python tokenizers and the pinned ONNX tokenizer on five samples per model, including FIM markers and Unicode. The reference check compares token IDs and decoding, not floating-point model logits. StarCoder uses <fim_prefix>, <fim_suffix>, <fim_middle>. Qwen uses the corresponding pipe-delimited tokens. Smol has no FIM markers. The worker uses FIM when a suffix exists and greedy generation with bounded output. The tokenizer check found no mismatch on these samples. A full reference model inference comparison was not performed.

Context selection did not improve holdout prefix or syntax scores. Deterministic identifier ranking remains an experiment with unit coverage. Existing CodeMirror suggestions retain priority. No model qualifies for public activation. Private settings expose context selection, manual or automatic suggestions, download consent, removal and session counters when the experiment build flag is enabled.

A renewed Chromium probe exposed WebGPU but returned no adapter. GPU inference and memory remain unmeasured. No browser security settings were weakened.

## Acquisition

[CodeParrot Small](https://huggingface.co/codeparrot/codeparrot-small) has no selected maintained browser ONNX artifact. Conversion requires validating tokenizer and generation behavior. [Wisp Coder](https://huggingface.co/philipjohnbasile/wisp-coder-110m) offers FIM weights and an additional prediction component. A maintained browser ONNX artifact was not identified. [CodeGen Multi](https://huggingface.co/Xenova/codegen-350M-multi/tree/ac41648dc036bf162d84774a3a6858b035d73861/onnx) has quantized decoder files but the older export needs runtime compatibility testing and is not a FIM model. These candidates were not benchmarked. Further conversion or training requires a new decision.

## Reproduce

Start the Vite development server. Set RUNIUM_BENCH_URL to its benchmark page and run `RUNIUM_BENCH_HOLDOUT=1 RUNIUM_CONTEXT_STRATEGY=declarations node scripts/benchmark-local-completion.mjs starcoder wasm 128 8 q8`. The browser downloads pinned model artifacts on first use. Tokenizer comparison requires Python `tokenizers==0.22.2` and `node scripts/verify-completion-tokenizers.mjs`. No source is sent to an inference service.
