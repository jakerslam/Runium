# Python runtime

Status snapshot: 2026-12-21. Ratings describe verified Runium workflows, not upstream runtime capability alone.

## Runtime acquisition tournament

| Candidate | Fit for Runium | Decision |
| --- | --- | --- |
| [Pyodide](https://github.com/pyodide/pyodide) | CPython compiled for WebAssembly/Emscripten, browser JavaScript integration, and a maintained catalogue with scientific wheels. Current upstream release: 314.0.8. The project is MPL-2.0; bundled packages retain their own licenses. | Selected. Runium lazily loads it in an opaque-origin sandboxed frame and dedicated worker from jsDelivr. |
| [CPython WebAssembly](https://github.com/python/cpython) | Useful portable interpreter builds, but no equivalent browser package catalogue or JavaScript host integration is already wired into Runium. A replacement would need package, filesystem, and browser I/O layers. | Not adopted for this browser-first scientific workflow. Revisit if the upstream browser host and package ecosystem mature. |
| [MicroPython WebAssembly](https://github.com/micropython/micropython/tree/master/ports/webassembly) | Small interpreter aimed at embedded systems. Its language and standard-library profile is not a substitute for CPython curriculum work or the SciPy stack. | Not selected for the general Python project runtime. |
| [Brython](https://github.com/brython-dev/brython) | Python syntax running in the browser with direct DOM access. It does not supply the CPython native-extension package ecosystem needed for this campaign. | Not selected for general scripts and scientific computing. |
| [Skulpt](https://github.com/skulpt/skulpt) | Small JavaScript implementation used for introductory teaching. Its documented language subset and package support are narrower than CPython and do not cover the scientific baseline. | Not selected as the main runtime. |

## Existing integration

Runium's NotebookKernelFrame hosts a worker in an iframe with sandbox set to allow-scripts and an opaque origin. Pyodide 314.0.8 is loaded only after a Python run. The worker calls `loadPackagesFromImports`, captures stdout, stderr, Matplotlib figures, and Python exceptions, and has bounded output plus a timeout that resets the frame and worker.

The Code Studio Python panel runs a project entry file and can run unittest files. A Python starter opens that panel, `.py` files use CodeMirror's Python grammar, and the scientific package picker maps distribution names to Python import names. The project wrapper stages selected files in the kernel's in-memory filesystem and offers changed output files for explicit application to the project. For nested entry files, it also puts the entry file's directory on Python's import path so sibling modules can be imported.

Project runs accept a bounded, prefilled list of Unicode input lines, one per `input()` call. The worker feeds those lines through Pyodide's standard input hook; the panel does not have a live prompt bridge. Captured Matplotlib PNG figures render in the panel.

## Verified scope and limits

### Original curriculum corpus

`src/runtime/pythonCurriculumBenchmarks.ts` contains 150 original deterministic cases across 15 core skill families: numeric operators, strings, conditionals, loops, functions, lists, tuples, sets, dictionaries, comprehensions, search and sorting, recursion and dynamic programming, classes and objects, iterators and generators, and exceptions and validation.

Every case records a prompt, expected value, two distinct accepted implementations, and one known incorrect implementation. On commit `049658e573980e14ed672b2a87d14bfea7e3bd29`, the host unit test checked the corpus shape and all 450 solutions. Browser acceptance also ran all 450 solutions in Pyodide 314.0.8; all passed. This is evidence for those exact tasks, not every construct in each family or every valid learner approach.

### Browser acceptance and measurements

The same CI run passed the Python project browser workload for NumPy, pandas, Matplotlib, SciPy, SymPy, scikit-learn, NetworkX, and Pillow. It also passed the Unicode input round trip, rendered two Matplotlib figures, exercised the offline MarketDemand analyzer with deterministic records, and cancelled an infinite loop while restoring the Run control.

GitHub Actions [run 50806117427](https://github.com/jakerslam/Runium/actions/runs/50806117427) completed successfully: 295 unit tests, 68 browser tests passed, one browser test skipped, and the versioned production archive and prerelease were published. In that Linux Chromium run, the Python E2E logged 3.7 seconds for the NumPy cold run, 3.2 seconds for the warm Matplotlib run, 3.0 seconds for MarketDemand, 6.3 seconds for the grouped scientific-package workload, and 3.5 seconds for scikit-learn. These are single-run CI timings, not user-device or mobile performance guarantees.

See the [curriculum compatibility matrix](python-curriculum.md) for task-level evidence and topics that remain untested. The [MarketDemand dogfood audit](python-marketdemand.md) explains the offline route and full-application limits.

The integration still has these limits:

- Project runs accept bounded, prefilled Unicode input lines. There is no live prompt bridge, so this is still not a terminal REPL.
- Project files are copied into a temporary runtime directory for each project run. There is no persistent Python virtual filesystem or reliable package environment per project yet.
- The project panel exposes curated runtime wheels. This is not a full PyPI installation workflow; native extensions and packages that need operating-system services remain unsupported.
- The browser workload checks one small task for each of the eight curated scientific packages. This is package execution evidence, not broad compatibility coverage.
- Python tracebacks are returned as text. There are no breakpoints, stepping controls, or variable inspector.
- Browser memory and execution time remain shared with the host. The worker can be terminated, but the browser cannot enforce container-grade memory or security limits.
- Python stdout, stderr, test results, generated files, and Matplotlib figures are shown in the project panel. Persistent datasets and downloadable artifact management still need work.
- The MarketDemand workload calls the analyzer on deterministic local records. It does not validate interactive setup or live Census and Google Places API access.

## Capability ratings

| Dimension | Verified rating | Evidence / next gate |
| --- | ---: | --- |
| Python language compatibility | 6/9 | CPython via Pyodide, but the full language surface is not benchmarked in Runium. |
| Basic script execution | 7/9 | Single and multifile project runner; browser acceptance exercises scripts, stdin, figures, and cancellation. |
| Multifile development | 5/9 | Local module files are staged together; durable virtual filesystem and browser nested-project fixture remain. |
| Interactive console | 4/9 | Notebook cells retain kernel state; project runs support prefilled input lines, with no live prompt or terminal REPL. |
| Package management | 5/8 | Eight curated wheels have browser smoke workloads; there is no declared environment lock or general PyPI UX. |
| Scientific computing | 5/8 | Small browser workloads exercise NumPy, pandas, SciPy, Matplotlib, SymPy, scikit-learn, NetworkX, and Pillow; broader datasets and workloads remain. |
| Data visualization | 6/8 | Browser acceptance renders two captured Matplotlib figures; downloadable artifacts and broader chart checks remain. |
| Editor intelligence | 3/8 | Python syntax parsing and editor basics; no Python semantic language service or lint/format pipeline. |
| Debugging | 3/6 | Tracebacks and worker reset; no stepping debugger. |
| Curriculum compatibility | 5/9 | A 150-case browser corpus checks two correct implementations and rejects one incorrect implementation per case; the matrix has broader gaps. |
| Reliability | 6/9 | Browser acceptance exercises cancellation and worker restart with output bounds and a Pyodide timeout; memory/resource guarantees remain browser-limited. |
| Developer experience | 5/8 | Python starter and run panel include stdin, tests, packages, figures, and result output; persistent environments and tooling remain. |

## Next verification gates

1. Expand package workloads to cover larger datasets, failure modes, and numerical tolerances.
2. Add a live prompt bridge; current project input is prefilled and line-based.
3. Give Python projects a persistent isolated filesystem and declarative dependency settings.
4. Add structured Python diagnostics, formatting, and deterministic language tooling.
5. Measure lazy load, warm run, package load, and memory on desktop and mobile hardware.
6. Expand the curriculum matrix with more subjects and valid solution strategies.
