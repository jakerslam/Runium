# Python curriculum compatibility matrix

Status snapshot: 2026-12-21. This matrix tracks execution evidence separately from lesson quality. “Partially verified” means a bounded representative workload ran in Runium's Pyodide browser worker; it does not claim broad topic coverage.

## Capability matrix

| Curriculum subject | Status | Evidence / remaining gate |
| --- | --- | --- |
| Variables and assignment | Partially verified | Assigned values are exercised across the deterministic corpus; scope patterns remain untested. |
| Numbers and arithmetic | Partially verified | Ten arithmetic contracts passed in the browser corpus. |
| Strings and formatting | Partially verified | String tasks plus a Unicode `input()` round trip passed; formatting breadth remains. |
| Booleans and comparisons | Partially verified | Conditional threshold cases exercise comparisons; broader truth tables remain. |
| Operators | Partially verified | Arithmetic and set operations are covered; identity, precedence edge cases, and broader membership cases remain. |
| Conditional statements | Partially verified | Ten pass/retry boundary cases passed. |
| Loops | Partially verified | Ten bounded summation cases passed; nested-loop behavior is not sampled. |
| Functions and return values | Partially verified | Clamp-function tasks passed; defaults, variadics, and multiple return patterns remain. |
| Scope and closures | Not yet verified | Add local, global, and nonlocal binding cases. |
| Lists | Partially verified | Ten reverse-list tasks passed; aliasing, mutation, and slicing remain. |
| Tuples | Partially verified | Ten unpack/reverse tasks passed; immutability and nested tuples remain. |
| Sets | Partially verified | Ten intersection-count tasks passed; broader set operations remain. |
| Dictionaries | Partially verified | Ten value-sum tasks passed; updates, missing keys, and ordering remain. |
| Comprehensions | Partially verified | Ten filtered list-comprehension tasks passed; set and dict comprehensions remain. |
| Modules and local imports | Supported with limitations | Project runs stage local files and add the entry directory to the import path; nested sibling import has a host regression test, not a browser project-layout test. |
| Packages and imports | Supported with limitations | Browser smoke workloads load the eight curated scientific packages. This is not unrestricted PyPI. |
| Exceptions | Partially verified | Ten integer-validation cases exercise `ValueError`; exception messages and traceback locations remain untested. |
| File handling | Supported with limitations | Temporary kernel files can be read and changed files can be applied; durable project filesystem is pending. |
| Classes and objects | Partially verified | Rectangle class cases passed; inheritance, identity, and richer object behavior remain. |
| Inheritance | Not yet verified | Add overriding and method-resolution cases. |
| Iterators | Partially verified | Generator expressions and generator functions passed; custom iterator protocol and exhaustion remain. |
| Generators | Partially verified | Ten bounded yield-and-sum tasks passed; `send()`, cleanup, and exception behavior remain. |
| Decorators | Not yet verified | Add wrapper behavior and metadata cases. |
| Context managers | Not yet verified | Add success and exception exit-path cases. |
| Regular expressions | Not yet verified | Confirm the selected Pyodide regex module and workload. |
| Type annotations | Not yet verified | Static checking is not integrated. |
| Searching | Not yet verified | The ranking tasks use sorting; linear and binary search are not tested. |
| Sorting | Partially verified | Ten ranked-value tasks passed; stability and custom key behavior remain. |
| Recursion | Partially verified | Recursive Fibonacci tasks passed; broader base cases and recursion limits remain. |
| Trees | Not yet verified | Add traversal and tree-shape comparisons. |
| Graphs | Partially verified | NetworkX shortest-path workload passed; broader graph algorithms remain. |
| Hash tables | Not yet verified | Add collision-independent dictionary/set behavior cases. |
| Dynamic programming | Not yet verified | The Fibonacci group includes an iterative solution, but no memoized or tabulation workload. |
| Algorithm complexity | Not yet verified | Assess growth properties with bounded deterministic inputs. |
| Testing | Supported with limitations | The project runner can run `unittest`; the browser corpus validates alternate solutions, but test discovery and failure diagnostics need their own browser cases. |
| NumPy | Partially supported | Browser smoke workload checks array summation; broader numeric and tolerance cases remain. |
| pandas | Partially supported | Browser workload checks grouping and runs the MarketDemand analyzer on deterministic records; broader data cleaning and display cases remain. |
| Data cleaning | Not yet verified | Add a small original CSV with explicit expected output. |
| Statistics and probability | Not yet verified | Verify distributions and seeded sampling. |
| Visualization | Partially supported | Two Matplotlib figures are captured and rendered in the browser panel; broader chart and artifact workflows remain. |
| Regression | Partially supported | Browser smoke workload fits and predicts with scikit-learn LinearRegression; scoring and varied data remain. |
| Classification | Not yet verified | Verify a small deterministic dataset and seeded classifier. |
| Clustering | Not yet verified | Verify deterministic preprocessing and clustering labels/metrics. |
| Feature preprocessing | Not yet verified | Cover scaling, encoding, and missing values. |
| Model evaluation | Not yet verified | Cover train/test separation and deterministic metrics. |
| Numerical methods | Partially verified | SciPy linear algebra norm runs; solver, integration, and optimization behavior remain. |
| Linear algebra | Partially verified | A SciPy norm workload passed; matrix solves and numerical tolerances remain. |
| Differential equations | Not yet verified | Check package support and browser runtime cost before promising coverage. |
| Symbolic mathematics | Partially supported | Browser workload solves a SymPy polynomial; broader symbolic behavior remains. |
| Probability | Not yet verified | Add seeded distribution and combinatorics workloads. |
| Simulation | Not yet verified | Verify bounded seeded simulations. |
| Optimization | Not yet verified | Check SciPy optimizers with finite limits and tolerances. |

## Browser evidence

On commit `049658e573980e14ed672b2a87d14bfea7e3bd29`, GitHub Actions ran the suite with Pyodide 314.0.8 in Chromium:

- The deterministic corpus contains 150 original contracts in 15 skill families. Each has two distinct accepted solutions and one known incorrect solution; all 450 solution checks passed in the browser.
- The browser acceptance workload passed for NumPy, pandas, SciPy, Matplotlib, SymPy, scikit-learn, NetworkX, and Pillow.
- Project input passed a two-line Unicode case. The panel rendered two Matplotlib PNG figures.
- The offline MarketDemand analyzer source passed against deterministic local records.
- Cancelling an infinite loop stopped execution and restored the Run control.
- Workflow run [50806117427](https://github.com/jakerslam/Runium/actions/runs/50806117427) passed 68 browser tests, 295 unit tests, and the production archive build.

The CI runner reported 3.7 seconds for a NumPy cold run, 3.2 seconds for the warm Matplotlib run, 3.0 seconds for the MarketDemand workload, 6.3 seconds for the grouped scientific-package workload, and 3.5 seconds for scikit-learn. These are single-run Linux Chromium observations, not mobile or user-device performance guarantees.

## Benchmark acceptance rule

A subject moves to Fully supported only after a representative exercise passes in the actual Pyodide browser worker, including a correct alternate solution and at least one incorrect solution. Host-CPython adapter tests do not count as browser runtime evidence. Record package/runtime versions, test inputs, elapsed time, and browser-specific limitations with each promotion. Current browser evidence covers the named tasks only and does not establish complete CPython compatibility.
