# Native inference dogfood

## Environment

Apple Silicon arm64, macOS 26.5.1, 11 available CPU cores and 18 GiB unified system memory. Ollama 0.40.25. One installed `qwen2.5:0.5b` model, Q4_K_M, approximately 398 MB on disk. The model advertised completion and tools. The isolated runtime log identified an Apple M3 Pro Metal device and reported 457 MiB of device allocations for the offline request, including 373 MiB of model weights, 48 MiB of context and 36 MiB of compute buffers. Peak system memory was not measured. The model is not the Qwen Coder catalog model.

## Method

Paired through the Local AI dialog in Chromium, selected the installed model and sent ten prompts through Vibe Code in separate conversations. The project task attached the active file explicitly. The raw results record elapsed wall time and the first visible rendered text measured by browser polling. These values include UI and bridge overhead, and are approximate. The trial used the default 4096 context and 1024 response token limit. The raw text includes rendered code controls. This is one trial per task, without controlled cold starts.

A separate Ollama process was started with cloud disabled and an OS sandbox denying non-loopback outbound connections. An external curl request failed DNS resolution under that sandbox. Chromium requests were restricted to loopback during the test. A real Vibe Code response completed. The sandbox was stopped afterward. This verifies the tested path, not every OS or runtime configuration.

An optional calibration completed with approximately 1,196 ms to first output, 159.5 tokens/s and a maximum browser frame gap of 33 ms. This was a single warm-session observation. Throughput is estimated from output tokens and elapsed streaming time.

## Quality

| Task | Observation |
| --- | --- |
| JavaScript explanation | Correctly described mapping and doubling. |
| Attached project | Recognized the counter HTML but claimed it could not access the file and inferred details. |
| Bug identification | Incorrectly changed the starting index to 2. The actual bug is the inclusive upper bound. |
| CSS | Included a usable centering technique amid unrelated markup. |
| HTML | Produced a full page with unnecessary code and an invented `clickable` property. |
| TypeScript | Inspect the raw response for the proposed validation. Manual review remains necessary. |
| Python | Responded about HTML instead of explaining the Python output. |
| Regression test | Verbose and unreliable. Review the assertions before use. |
| Structured proposal | Returned an array and different property names, failing the requested schema. |
| Multi-file change | Included inconsistent event handlers and duplicated functions. |

The model can help with very simple explanations. It is unsuitable for automatic changes. Its structured output did not justify enabling proposal parsing or application. Existing deterministic tooling and reviewed external providers remain available. No other model was downloaded or benchmarked, and no conclusions about the 1.5B, 3B or 7B catalog tiers follow from this trial.

## Answers

1. Yes, installed compatible models stream in Vibe Code.
2. Yes, the tested local path needed no API credentials and worked with non-loopback networking blocked.
3. Only the 0.5B model was tested. It was useful for a simple explanation and unreliable for coding changes.
4. Memory estimates are preliminary. Calibration can provide local evidence but cannot guarantee a comfortable experience.
5. No controlled native-versus-browser conversational comparison was performed. The earlier browser completion tournament measured a different task and workload.
6. llama.cpp and LM Studio need separate fixed endpoint adapters, identity and capability checks, streaming cancellation and platform testing.

## Onboarding and remaining work

The pairing flow requires a separate terminal process and browser local-network permission where applicable. A missing runtime can be started and discovery retried. Switching between installed models and larger-model performance remain unverified on this machine. Multi-file proposals are intentionally unavailable for local models. Other hardware classes, dedicated GPU measurements, full system memory pressure and sustained editor responsiveness need further testing.
