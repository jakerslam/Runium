# Runtime architecture verification

## Results

- [Architecture decision](../architecture/runtime-architecture-tournament.md) compares browser compilation, native execution, WebContainers and containers. Only browser and native were exercised with the same full-stack fixture. Docker was unavailable and no WebContainers production license or prototype was acquired.
- [Compatibility replay](runtime-compatibility-replay.md) imported all 24 pinned projects using the rendered interface. Three rendered an edited source marker and recovered it after reload. All 24 produced an export for comparison. This is an observation harness, not 24 complete application acceptance passes. External services were blocked and framework tooling remains limited.
- [Scale measurements](evidence/runtime-architecture/scale.json) use synthetic Chromium projects of 100, 500, 1,000, 2,500, 5,000 and 10,000 files. Each completed import, navigation, editing, save, reload, search and ZIP integrity comparison. At 10,000 files the edit/save sequence took 23,696 ms and export 5,628 ms. The sequence includes typing and UI waits; browser heap reported 747 MB. These are single-run development-machine observations, not latency guarantees.
- [Source export](large-project-export.md) documents bounded worker output, cancellation, secret exclusions and independent ZIP hash verification. Browser memory remains bounded by available device memory.
- The production source-integrity replay on the v0.28.5 deployment passed nested HTML, UTF-8/BOM and binary preservation checks. This verifies the deployed baseline, not the new release.
- [Visual evidence](runtime-visual-polish.md) covers console and terminal themes. [Security review](runtime-security-review.md) records the focused independent review and remaining security gates.
- [OmniRoute autopsy](omniroute-runtime-autopsy.md) records a bounded upstream build attempt and simulated gateway checks. No live inference or paid infrastructure was enabled.

## Remaining gates

A full browser-hosted Node or container comparison, full application-specific compatibility tasks, physical mobile testing, broader visual review and independent production security acceptance remain open. The private native companion runs with host permissions and is not a container. Shared inference remains disabled pending provider authorization, tenant isolation and expenditure controls.

Reproduce the UI scale run with `node scripts/benchmark-large-project.mjs` against a running development server, setting `RUNIUM_STUDIO_ORIGIN` as needed. Reproduce the corpus using the pinned corpus fetch instructions and `RUNIUM_COMPAT_CORPUS_PATH`. Use `scripts/report-runtime-tournament.mjs` to summarize results. The local full-stack replay uses `scripts/native-runtime-dogfood.mjs` with the private companion enabled.
