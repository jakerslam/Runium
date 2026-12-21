# MarketDemand dogfood audit

Status snapshot: 2026-12-21. This is a source compatibility audit, not a claim that the application has been ported or run in Runium.

## Repository findings

The public MarketDemand Analyzer describes itself as a Python 3.13 data analysis project using local JSON datasets and external data sources. Its dependency file claims the project uses only the standard library, while the application source imports pandas in `marketdemand/python_app/analyzer.py` and requests in `marketdemand/python_app/data_sources.py`. The declared environment therefore does not match the imports that the application currently needs.

The entry point is nested at `marketdemand/python_app/main.py`, alongside sibling modules. Its workflow calls `input()` through filter setup and also includes Census and Google Places requests. Runium currently has no interactive `input()` bridge, and the Pyodide worker's browser network policy does not permit those live API calls. Selecting a curated package cannot remove those runtime and network constraints.

## Compatibility route

The useful offline slice is the analyzer logic, with a small checked-in fixture and explicit expected results. It can exercise the pandas path without starting the interactive or network-backed workflow. Runium's curated package selector includes pandas. The project runner now adds a nested entry file's containing directory to `sys.path`, covering the repository's sibling-module layout.

## Evidence and remaining gates

- A wrapper regression case covers a nested entry importing a sibling module under host CPython. Browser acceptance for a real nested project and pandas workload is still pending.
- The current Python browser acceptance case exercises NumPy, not MarketDemand's analyzer.
- A future dogfood run should stage `analyzer.py` and a deterministic fixture, select pandas, run an offline calculation, and compare exact or tolerance-based output.
- Full MarketDemand startup remains outside the current compatibility claim until input handling and live API access have explicit supported designs.
