# Runium UX Playtest Campaign

Repeat this playbook in three Dogfood → Autopsy → Polish → Replay cycles. Use the rendered app in a browser and create projects through its controls. Do not seed storage or bypass workflows. Keep user data and customized layouts intact.

## Representative workflows

1. Simple Dev: create and refine a responsive landing page; save and export it.
2. Interactive JavaScript: add behavior, trigger a runtime error, inspect console, recover, and verify preview.
3. Advanced Dev: create a multifile TypeScript app and a component-based React app; navigate files, test imports, debug, and persist.
4. External package/assets: add a dependency and local asset, preview, export, and reimport.
5. GitHub: import a repository only when authorized; edit, commit, and verify persistence.

## Evidence to record

For every issue record objective, reproduction, expected and actual behavior, interaction count, severity (1–5), estimated frequency (1–5), proposed fix, and before/after evidence. Capture screenshots when layout or feedback is involved. Score each workflow from 1–10 on discoverability, responsiveness, efficiency, visual clarity, consistency, recovery, and overall usability. Note elapsed time, clicks, errors, and viewport.

## Cycle gates

1. Dogfood the workflows and establish baseline scores.
2. Autopsy the most frequent/high-impact friction; distinguish observed evidence from assumptions.
3. Polish a small number of fixes in the existing architecture.
4. Replay the same steps and viewport; compare clicks, time, errors, screenshots, and scores.
5. Add regression coverage for interaction changes and run the suite/build when shipping a completed cycle.

Repeat all five gates at least three times. Record blocked workflows explicitly; never count an attempted action as a successful workflow. Do not publish or push without authorization.

## Cycle register

| Cycle | Workflow exercised | Baseline → replay | Friction fixed | Evidence |
|---|---|---|---|---|
| 1 | Simple Dev counter starter; preview, layout, save controls | In progress | — | Local rendered app, 2026-12-20 |
| 2 | Pending | — | — | — |
| 3 | Pending | — | — | — |

## Initial friction register

| Objective | Reproduction | Expected | Actual | Interactions | Severity / frequency | Proposed improvement | Before/after |
|---|---|---|---:|---:|---|---|
| Understand first workspace state | Open local app and wait for workspace | Loading feedback resolves promptly into an actionable editor | Brief “Loading Runium…” state, then starter project appears | 0 | 2 / 5 | Measure cold start and make load transition clearly bounded; retain useful starter content | Pending |
