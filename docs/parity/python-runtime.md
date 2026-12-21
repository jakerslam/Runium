# Python runtime

Status snapshot: 2026-12-21. Ratings describe verified Runium workflows, not upstream runtime capability alone.

## Runtime acquisition tournament

| Candidate | Fit for Runium | Decision |
| --- | --- | --- |
| [Pyodide](https://github.com/pyodide/pyodide) | CPython compiled for WebAssembly/Emscripten, browser JavaScript integration, and a maintained catalogue with scientific wheels. Current upstream release: 314.0.8. The project is MPL-2.0; bundled packages retain their own licenses. | Selected. Runium already lazily loads it in an opaque-origin sandboxed frame and dedicated worker from jsDelivr. |
| [CPython WebAssembly](https://github.com/python/cpython) | Useful portable interpreter builds, but no equivalent browser package catalogue or JavaScript host integration is already wired into Runium. A replacement would need package, filesystem, and browser I/O layers. | Not adopted for this browser-first scientific workflow. Revisit if the upstream browser host and package ecosystem mature. |
| [MicroPython WebAssembly](https://github.com/micropython/micropython/tree/master/ports/webassembly) | Small interpreter aimed at embedded systems. Its language and standard-library profile is not a substitute for CPython curriculum work or the SciPy stack. | Not selected for the general Python project runtime. |
| [Brython](https://github.com/brython-dev/brython) | Python syntax running in the browser with direct DOM access. It does not supply the CPython native-extension package ecosystem needed for this campaign. | Not selected for general scripts and scientific computing. |
| [Skulpt](https://github.com/skulpt/skulpt) | Small JavaScript implementation used for introductory teaching. Its documented language subset and package support are narrower than CPython and do not cover the scientific baseline. | Not selected as the main runtime. |

## Existing integration

Runium's NotebookKernelFrame hosts a worker in an iframe with sandbox set to allow-scripts and an opaque origin. Pyodide 314.0.8 is loaded only after a Python run. The worker calls loadPackagesFromImports, captures stdout, stderr, Matplotlib figures, and Python exceptions, and has bounded output plus a timeout that resets the frame and worker.

The Code Studio Python panel runs a project entry file and can run unittest files. A Python starter now opens that panel, .py files use CodeMirror's Python grammar, and the scientific package picker maps distribution names to Python import names. The project wrapper stages selected files in the kernel's in-memory filesystem and offers changed output files for explicit application to the project. For nested entry files, it also puts the entry file's directory on Python's import path so sibling modules can be imported. Project runs accept prefilled input lines, one per input() call, and captured Matplotlib PNG figures render in the panel.

## Verified scope and limits

## Original curriculum corpus

`src/runtime/pythonCurriculumBenchmarks.ts` contains 150 original, deterministic cases across 15 core skill families. Every case records a prompt, expected value, two distinct accepted implementations, and one known incorrect implementation. The host test checks the corpus shape and solutions; browser acceptance executes all 450 implementations in the isolated Pyodide worker.

The corpus is a reproducible baseline for those specific tasks. It does not promote every curriculum subject in the matrix to supported, and it does not test all valid learner approaches.

The Python adapter has host-CPython unit tests and a browser acceptance flow for project creation, nested imports, NumPy, prefilled input(), Matplotlib figure rendering, and 150 deterministic curriculum contracts. The corpus checks two correct solutions and one known incorrect solution per case in Pyodide. These checks do not establish complete CPython compatibility.

The integration still has these limits:

- input() has no interactive prompt bridge. The panel is a run-and-result surface, not a terminal REPL.
- Project files are copied into a temporary runtime directory for each project run. There is no persistent Python virtual filesystem or reliable package environment per project yet.
- The project panel exposes curated runtime wheels. This is not a full PyPI installation workflow; native extensions and packages that need operating-system services remain unsupported.
- Package visibility is not the same as successful representative workloads. The eight scientific packages still need browser execution evidence.
- Python tracebacks are returned as text. There are no breakpoints, stepping controls, or variable inspector.
- Browser memory and execution time remain shared with the host. The worker can be terminated, but the browser cannot enforce container-grade memory or security limits.
- Python output and generated files are handled by the existing panel. A general-purpose artifact viewer, persistent datasets, and downloadable artifact management still need work.

## Capability ratings

| Dimension | Verified rating | Evidence / next gate |
| --- | ---: | --- |
| Python language compatibility | 6/9 | CPython via Pyodide, but the full language surface is not benchmarked in Runium. |
| Basic script execution | 7/9 | Single and multifile project runner; a browser acceptance test exercises a simple script. |
| Multifile development | 5/9 | Local module files are staged together; durable virtual filesystem and import diagnostics are not present. |
| Interactive console | 3/9 | Notebook-style cells retain kernel state; input() and a project REPL are not integrated. |
| Package management | 4/8 | Curated runtime wheels and import discovery; no declared environment lock or general PyPI UX. |
| Scientific computing | 4/8 | Pyodide catalogue contains the intended stack; representative Runium workloads remain to be executed and recorded. |
| Data visualization | 5/8 | Matplotlib capture exists; multi-figure inspection and artifact management are incomplete. |
| Editor intelligence | 3/8 | Python syntax parsing and editor basics; no Python semantic language service or lint/format pipeline. |
| Debugging | 3/6 | Tracebacks and worker reset; no stepping debugger. |
| Curriculum compatibility | 2/9 | Matrix and benchmark corpus are being established; coverage is not yet verified. |
| Reliability | 5/9 | Opaque-origin worker, bounded output, cancellation, and timeout reset; broader failure testing is pending. |
| Developer experience | 4/8 | Python starter and run panel exist; view continuity and package workflow need more dogfooding. |

## Next verification gates

1. Verify all eight scientific packages with actual Pyodide workloads.
2. Add an interactive input protocol and test cancellation and Unicode input.
3. Give Python projects a persistent isolated filesystem and declarative dependency settings.
4. Add structured Python diagnostics, formatting, and deterministic language tooling.
5. Measure lazy load, warm run, package load, and memory on desktop and mobile hardware.
6. Finish curriculum exercise contracts, original benchmarks, and the Python curriculum matrix.
