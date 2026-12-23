# Dogfood IV

## Scope and baseline

Baseline [02d2867](https://github.com/jakerslam/Runium/commit/02d2867eb718c1666df1721ced79df381e27cb40). [PR 79](https://github.com/jakerslam/Runium/pull/79) fixes editable SVG preview references discovered during the portfolio workflow. Merge b42093df92379a431605a5a2053aaead01276422 is deployed on [Runium](https://runium.vercel.app/). The [branch release workflow](https://github.com/jakerslam/Runium/actions/runs/51456318587) passed. Main deployment was READY when checked.

Reviewed the [previous assessment](fortification-release-assessment.md), [friction register](fortification-friction-register.md), [provider boundaries](../architecture/development-providers.md), [native recovery](../native-runtime/recovery.md), and existing AI Connections and browser coverage. The previous checkpoint remains the reference for earlier native and recovery tests.

## Tournament evidence

All browser sessions below used Chromium UI automation in fresh contexts. No independent human participated. Screenshots show the rendered product and are not proof of functional correctness on their own.

| Session | Outcome |
| --- | --- |
| A | Built a responsive portfolio through editors, imported a local SVG, toggled theme, checked image decoding, saved, reloaded, exported and reimported. 20 clicks, 1,831 ms to first meaningful edit, 3,008 ms to first preview, 4,494 ms total. [Workspace](dogfood-iv-evidence/portfolio-workspace.png), [preview](dogfood-iv-evidence/portfolio-preview.png), [source fixture](dogfood-iv-evidence/portfolio.zip). |
| B | Built a React/TypeScript dashboard with nested components, local data, searchable/filterable metrics, chart and form. Verified search and empty state, saved and reimported. 25 clicks, 6,758 ms total. [Workspace](dogfood-iv-evidence/dashboard-workspace.png), [source fixture](dogfood-iv-evidence/dashboard.zip). |
| C | Imported [TodoMVC](https://github.com/tastejs/todomvc) at ff43b02e59dfa604386bb382034b2cd07c2bcd8a, MIT. Preserved the selected ES6 example source, lockfile, configuration and license. Adapted webpack-only imports for browser preview, fixed in-memory-only storage and ID reuse after reload, added local styling, checked two entries across rerun and reload, exported. [Original source](dogfood-iv-evidence/todomvc-original.zip), [maintained source](dogfood-iv-evidence/todomvc-maintained.zip), [workspace](dogfood-iv-evidence/maintenance-workspace.png). Generated dist and repository-wide examples were outside the selected example. Webpack build was not run. |
| D | Real signed-in Codex CLI used Runium MCP only for a stockroom application. 21 completed tool calls, zero forbidden shell/file operations reported. Agent reported 11 tests passed, corrected the threshold, added search and persistent restock. Harness independently observed a clean build, running preview, inspected body and saved checkpoint. [Workspace](dogfood-iv-evidence/agent-workspace.png). Interactive agent preview inspection was limited to bounded text. |
| E | A real local MCP companion is exercised by the accompanying automated hybrid regression, including a UI edit, stale proposal rejection and refreshed source. This is protocol automation, not a second live agent session. |
| F | No live conversational API credentials were supplied. A fresh weather-card workflow uses an explicitly mocked provider to exercise failure, retry, rejection and acceptance. Live API generation remains unverified. |
| G | Real private Ollama bridge paired, discovered qwen2.5:0.5b, streamed, cancelled, disconnected and reconnected. First chunk 1,144 ms, chat 1,326 ms, total 4,496 ms. Model quality was not evaluated. |
| H | Private native browser replay reached install, which failed. The first attempts hit host process limits; a subsequent install returned failure without retained process output. Full-stack replay is unverified in this run. Public native execution remains disabled. |
| I | Fresh 390×844 context imported the portfolio, edited CSS, verified preview and image, saved, reloaded and exported. 10 clicks, 1,785 ms to first meaningful edit and 1,899 ms to preview after import, 3,518 ms total. [Workspace](dogfood-iv-evidence/mobile-workspace.png), [preview](dogfood-iv-evidence/mobile-preview.png). Physical keyboard and touch behavior remain unverified. |

The ZIP fixtures were repacked from the replay inputs and upstream source at the pinned commit. The UI export and reimport operations passed for the browser fixtures. These repacks are not byte-identical copies of the downloaded ZIPs.

## Visual review

The portfolio screenshot exposed a broken portrait when an editable SVG was referenced as a local asset. The fix resolves SVG text alongside binary data URLs. The desktop and phone images now render. The dashboard preview is narrow in the default Advanced layout and the source was pasted compactly, making review harder. The maintenance preview now has a readable responsive surface. This review was performed by the same agent, so independent visual review remains open.

## Reliability and recovery

The maintenance replay initially clicked Run and interacted with the old iframe before navigation finished. Waiting for the new frame resolved the automation race. This is a harness issue, not a confirmed product defect. The actual preview retained both items after rerun and browser reload. The Codex agent converted unrecognized assertions into named tests and reran them. Native installation failed on the private experiment and must be replayed with process output retained. No user projects were modified.

Five fresh-context performance samples in [CI run 51460282531](https://github.com/jakerslam/Runium/actions/runs/51460282531) measured editor ready 1,073 ms median / 1,146 ms p95, first preview 1,448 / 1,531 ms, edit to preview 149 / 194 ms, and save 79 / 89 ms. This run passed 153 browser tests and failed one visibility assertion in the mocked Vibe test. The preview document contained the expected heading while its panel was hidden. The assertion now checks the rendered document content. CI reports median and nearest-rank p95 in its log and attaches the raw samples. The interactive task times above include automation overhead and are not human timing measurements. No competitor hands-on timing was performed. The earlier [reference review](fortification-reference-review.md) is documentation-only.

## Distribution decision

The browser-native frontend wedge can support an invitation-only trial once feedback delivery is verified. The last production feedback probe returned 503 because the server-only RUNIUM_FEEDBACK_GITHUB_TOKEN was absent. Current delivery and notification were not verified in this run. The owner must configure a narrowly scoped token for the private feedback repository, redeploy, submit clearly marked synthetic feedback and verify the private issue and notification. Do not expose the token. Native execution stays private.

1. Developers may abandon Runium over narrow preview panels, complicated file navigation, unsupported build systems and uncertain feedback delivery.
2. Lightweight HTML/CSS/JS, browser-compatible React/TypeScript, local preview and portable source export are the strongest workflows. Native build parity is unproven here.
3. The tested portfolio, dashboard, browser maintenance and agent inventory tasks can be edited and previewed in Runium.
4. External work remains necessary for webpack-specific builds, physical-device checks, native operations and provider authentication. Source acquisition and packaging of the licensed upstream example were external setup.
5. The portfolio exposed broken editable SVG image references. The iframe navigation race affected replay automation. The agent found test discovery required named tests.
6. The SVG fix was verified in desktop and phone previews. No measured speedup claim is made from the individual task timings.
7. No new source-loss or security violation was observed. Browser eviction, concurrent saves, native same-user filesystem races and unconfined scripts remain risks documented in recovery and security review. Fresh conflict and failure injection coverage is incomplete.
8. Invite five users only after feedback delivery is confirmed. This is conditional readiness, with native, hybrid, Vibe and independent review gaps still open.
9. Pause new runtimes, cloud execution, visual builders, mandatory accounts, collaboration and additional AI providers. Prioritize persistence, preview reliability and discoverability.

See [the friction register](dogfood-iv-friction-register.md) for prioritized follow-up.
