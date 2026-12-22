# Internal Dogfooding Findings (Runium-in-Runium)

## Reusable workspace dogfooding playbook

1. Use an isolated browser project created through Project Options. Do not mutate IndexedDB, application storage or source to set up a scenario.
2. Exercise the workflow through rendered controls. Add functional assertions separately from `usability` annotations.
3. Capture a screenshot after setup, after the principal edit, at error/recovery, and after narrow-screen replay. Inspect images, not just test output.
4. Measure interaction count and wall time in Playwright. For repeated controls, record p50/p95 where useful. Save browser traces for unexplained failures.
5. Record each friction item with surface, reproduction, expected/actual behavior, evidence, severity, resolution and regression coverage in [`docs/quality/interaction-audit.md`](quality/interaction-audit.md). Keep the control map in [`docs/design/control-inventory.md`](design/control-inventory.md).
6. Fix one demonstrated source of friction, then replay the same workflow. If a run is blocked by a provider or third-party credential, test the honest configuration error and deterministic UI behavior; do not fake a successful production response.
7. Use the independent reviewer for a separate rendered pass. Preserve their findings even when they differ from local evidence; recheck the deployed commit before labeling a deployment-only defect fixed.
8. Before proposing a major view or runtime expansion, read the [competitive reference library](references/README.md), confirm the current [parity and release gates](roadmap/multimodal-development-vision.md), and collect task evidence from returning external users. Separate observed friction from feature requests, check licenses and operating/security costs, and run a bounded feasibility tournament before requesting implementation approval.

Run the isolated browser harness and the full checks with:

```sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5175 pnpm exec playwright test --workers=2
pnpm test
pnpm build
```

The current controls harness exercises 50 view switches, 30 Vibe panel resizes, 30 Project Options open/Escape cycles, 20 editor maximize/restore cycles, and 20 Dockview panel drags between existing groups. It uses visible Playwright interactions and records latency/count metrics, screenshots, and page errors separately from functional assertions. Edge-indicator split drops and editor tab reordering remain separate manual review items.

Evaluation of importing `jakerslam/Runium` into Runium:

1. **Editing Runium's source:** Works — TypeScript/TSX files open in CodeMirror 6 with syntax highlighting, multi-selection, and project-wide search.
2. **TypeScript diagnostics:** Partial — `codeStudioTypeScriptService` provides in-browser TS diagnostics, though `node_modules` types not snapshotted in `browserTypeFiles` are unavailable.
3. **Managing Runium's Git repository:** Works for shallow/branch workflows within the `4 MiB` `/api/git` transfer cap. Full-history clones of large repositories may exceed the `4 MiB` serverless payload cap.
4. **Compiling Runium (`vite build`):** Not supported in-browser — Runium's own build relies on `scripts/prepare.mjs` (Node `fs`, `esbuild` bundling worker, copying WASM) and Vite plugins.
5. **Running Runium's tests (`vitest`, `playwright`):** Not supported in-browser — requires Node.js and Chromium process execution.

**Key takeaway for next milestone:** Adding a lightweight browser-native virtual `node_modules` type-snapshot fetcher and a remote/WebContainer runner option will unlock full self-hosting.
