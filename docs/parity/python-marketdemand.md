# MarketDemand dogfood audit

Status snapshot: 2026-12-21. This records an offline analysis-path compatibility run and the limits on full application startup.

## Repository findings

The [MarketDemand Analyzer README](https://github.com/jakerslam/MarketDemandAnalizer/blob/043a7fbe7d47209ee217400936cf71cae2bbaf53/README.md) describes a Python 3.13 data-analysis project. Its [requirements file](https://github.com/jakerslam/MarketDemandAnalizer/blob/043a7fbe7d47209ee217400936cf71cae2bbaf53/requirements.txt) claims no external dependencies, while the [analyzer](https://github.com/jakerslam/MarketDemandAnalizer/blob/043a7fbe7d47209ee217400936cf71cae2bbaf53/marketdemand/python_app/analyzer.py) imports pandas and [data_sources.py](https://github.com/jakerslam/MarketDemandAnalizer/blob/043a7fbe7d47209ee217400936cf71cae2bbaf53/marketdemand/python_app/data_sources.py) imports requests. The declared environment therefore does not match the application imports.

The [entry point](https://github.com/jakerslam/MarketDemandAnalizer/blob/043a7fbe7d47209ee217400936cf71cae2bbaf53/marketdemand/python_app/main.py) is nested with sibling modules. It calls input() through filter setup and selects live Census and Google Places API sources. Runium's worker has no live prompt bridge and its browser network policy does not permit those live API calls.

## Offline dogfood workload

The acceptance test uses the upstream analyzer source snapshot at e2e/fixtures/marketdemand/analyzer.py and calls analyze_market with deterministic local business and population records. It selects pandas and checks the resulting TAM, business count, and DataFrame summary. This exercises the real analyzer code without launching interactive filter setup or making API requests.

A separate host-CPython wrapper regression test checks that a nested entry can import a sibling module. Browser acceptance does not yet run MarketDemand's full nested main.py project layout.

## Evidence and remaining gates

- The offline analyzer workload runs in the isolated Pyodide worker; it does not validate Census or Google Places.
- The package workload checks pandas plus the other curated package imports in bounded examples; it does not establish full scientific-stack compatibility.
- Full MarketDemand startup remains outside the current compatibility claim until live input and API access have supported designs.
