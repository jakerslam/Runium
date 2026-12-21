# Python curriculum compatibility matrix

Status snapshot: 2026-12-21. This document tracks execution capability separately from lesson quality. Runium has not completed curriculum benchmark runs yet. “Not yet verified” means the browser runtime might support a subject, but there is no recorded Runium benchmark proving it.

## Capability matrix

| Curriculum subject | Status | Evidence / gate |
| --- | --- | --- |
| Variables and assignment | Not yet verified | Add a deterministic browser exercise. |
| Numbers and arithmetic | Not yet verified | Add a deterministic browser exercise. |
| Strings and formatting | Not yet verified | Add Unicode and formatting cases. |
| Booleans and comparisons | Not yet verified | Add truth-table cases. |
| Operators | Not yet verified | Cover arithmetic, membership, identity, and precedence. |
| Conditional statements | Not yet verified | Cover branches and boundary values. |
| Loops | Not yet verified | Cover termination and nested iteration. |
| Functions and return values | Not yet verified | Test multiple valid implementations. |
| Scope and closures | Not yet verified | Cover local, global, and nonlocal bindings. |
| Lists | Not yet verified | Cover mutation, slicing, and aliasing. |
| Tuples | Not yet verified | Cover unpacking and immutability. |
| Sets | Not yet verified | Cover uniqueness and set operations. |
| Dictionaries | Not yet verified | Cover lookup, update, missing keys, and order. |
| Comprehensions | Not yet verified | Cover list, set, and dict comprehensions. |
| Modules and local imports | Supported with limitations | Project adapter stages local source files; package and filesystem behavior still needs browser cases. |
| Packages and imports | Supported with limitations | Pyodide bundled wheels load on demand; this is not unrestricted PyPI. |
| Exceptions | Not yet verified | Verify exception type, message, and traceback locations. |
| File handling | Supported with limitations | Temporary kernel files can be read and changed files can be applied; durable project filesystem is pending. |
| Classes and objects | Not yet verified | Cover methods, properties, and object identity. |
| Inheritance | Not yet verified | Cover overriding and method resolution. |
| Iterators | Not yet verified | Cover iterator protocol and exhaustion. |
| Generators | Not yet verified | Cover yield, send, and cleanup. |
| Decorators | Not yet verified | Cover wrapper behavior and metadata. |
| Context managers | Not yet verified | Cover success and exception exit paths. |
| Regular expressions | Not yet verified | Confirm the selected Pyodide regex module/workload. |
| Type annotations | Not yet verified | Static checking is not integrated yet. |
| Searching | Not yet verified | Add linear and binary search exercises. |
| Sorting | Not yet verified | Add stability, key functions, and custom comparators. |
| Recursion | Not yet verified | Cover base cases and bounded recursion. |
| Trees | Not yet verified | Add traversal and tree shape comparisons. |
| Graphs | Not yet verified | Verify NetworkX and traversal algorithms. |
| Hash tables | Not yet verified | Verify dictionary/set behavior and collision-independent tests. |
| Dynamic programming | Not yet verified | Add table-driven and memoized equivalents. |
| Algorithm complexity | Not yet verified | Assess growth properties with bounded deterministic inputs. |
| Testing | Supported with limitations | unittest runner exists; alternate correct solutions and browser behavior need tests. |
| NumPy | Partially supported | Bundled package available; representative Runium numerical tests pending. |
| pandas | Partially supported | Bundled package available; dataframe display exists; data-analysis cases pending. |
| Data cleaning | Not yet verified | Add a small original CSV with explicit expected output. |
| Statistics and probability | Not yet verified | Verify distributions and seeded sampling. |
| Visualization | Partially supported | Matplotlib figures are captured by the notebook kernel; artifact UX and chart tests pending. |
| Regression | Not yet verified | Verify scikit-learn fit, predict, and scoring in the browser. |
| Classification | Not yet verified | Verify a small deterministic dataset and seeded classifier. |
| Clustering | Not yet verified | Verify deterministic preprocessing and clustering labels/metrics. |
| Feature preprocessing | Not yet verified | Cover scaling, encoding, and missing values. |
| Model evaluation | Not yet verified | Cover train/test separation and deterministic metrics. |
| Numerical methods | Not yet verified | Verify SciPy routines with tolerances. |
| Linear algebra | Not yet verified | Cover NumPy matrices and SciPy solvers. |
| Differential equations | Not yet verified | Check package support and browser runtime cost before promising coverage. |
| Symbolic mathematics | Partially supported | SymPy is in the package catalogue; equation solving tests pending. |
| Probability | Not yet verified | Add seeded distribution and combinatorics workloads. |
| Simulation | Not yet verified | Verify bounded seeded simulations. |
| Optimization | Not yet verified | Check SciPy optimizers with finite limits and tolerances. |

## Benchmark acceptance rule

A subject moves to Fully supported only after a representative exercise passes in the actual Pyodide browser worker, including a correct alternate solution and at least one incorrect solution. Host-CPython adapter tests do not count as browser runtime evidence. Record package/runtime versions, test inputs, elapsed time, and any browser-specific limitations with each promotion.
