# Final quality closure checklist

Reviewed 2026-12-22. This checklist closes the browser-native Runium milestone at the scope supported by its local-first browser architecture.

| Class | Closure item | Evidence | Status |
| --- | --- | --- | --- |
| Release blocker | Preserve project source on portable ZIP export. | PR #26 is merged. Browser acceptance waits for the actual download, unpacks the archive, and checks `index.html`; deployed production export passed. | Resolved in production. |
| Release blocker | Keep Tailwind v4 build output debuggable. | PR #26 is merged. Inline source-map v3 URL, embedded authored CSS, decoded mapping check, and original source content are covered by unit/browser tests; its preview emitted an inline map, and production compiled and rebuilt arbitrary width/color utilities. | Resolved for CSS sources. Exact class-token locations in HTML/TSX remain unavailable from the scanner API. One production replay was transiently stale before seven consecutive passes; see R11. |
| Professional usability defect | Avoid the Project Options popover trapping Explorer tasks. | PR #26 is merged; production replay verified the popover closes on Save and the Explorer create menu opens. | Resolved in production. |
| Professional usability defect | Keep a stopped preview stopped until the user runs it. | PR #28 fixes the auto-run effect; production regression verifies stop persistence through a pending timer and source edits, explicit Run, and active auto-run. | Resolved in production; replay passed 3/3 at `1c15289` and again against current production (R12). |
| Professional usability defect | Explain local-folder behavior when the browser lacks File System Access. | Controlled browser acceptance removes `showDirectoryPicker`, uses Connect local folder, and checks the actionable Upload Folder/ZIP fallback. | App fallback verified; current user browser cannot provide folder picker. |
| Professional usability defect | Keep ordinary JavaScript diagnostics free of TypeScript-only DOM errors. | Real portfolio ZIP replay showed false TS2339 DOM-property errors; PR #26 makes the language service honor `checkJs` and defaults to syntax/lint feedback for JavaScript. | Unit, typecheck, build and browser acceptance passed; the same app tree is deployed to production. |
| Professional usability defect | Make archive conflict choices understandable and recoverable. | PR #30 adds path-specific Replace, Keep existing, and Keep both decisions, optional apply-to-remaining, explicit overwrite descriptions, and cancel-before-mutation. Unit and visible browser tests cover mixed and batch choices. | Candidate CI in progress; production replay pending. |
| Professional usability defect | Make a new Python starter runnable without editing it first. | PR #30 changes literal escape sequences to real line breaks and adds starter-source coverage. | Candidate CI in progress; production replay pending. |
| Competitive parity gap | Support browser-native compilation, source maps, package use, history and export. | [Parity matrix](../parity/codepen-2.md), compiler tests, browser acceptance and dogfood report. | Scoped parity is complete; hosted compiler breadth, arbitrary Node configuration and hosted services are partial or deferred. |
| Verification gap | Independently replay the exact merged build on production. | Main merge `7d21fa8` is deployed and the Stop Preview regression passed against it. PR #30 adds ZIP conflict and Python starter changes. | Replay those two workflows on the deployed PR #30 merge before closing this gate. |
| Verification gap | Fresh review by a separate reviewer. | Independent reviewers checked import-dialog accessibility, per-file semantics, cancellation, and security boundaries. They found no remaining issue in the candidate scope. | Candidate-specific review complete; whole-product ratings and physical assistive-technology testing remain separate gates. |
| External authorization dependency | Verify real Vibe Code streaming with an authorized server-side provider secret. | Current UI and deterministic proposal flows work; no live provider response was represented as real. | External gate. |
| External verification dependency | Compare equivalent editing tasks in an authenticated CodePen editor. | Public CodePen documentation was reviewed; authenticated editor previously returned HTTP 403. | External gate; access controls were not bypassed. |
| External verification dependency | Continue the portfolio through local folder access in the connected browser session. | The session lacked `window.showDirectoryPicker`; its own file chooser is restricted. The portfolio ZIP was imported through Runium in a separate controlled Playwright UI replay. | Folder-picker access remains an environment gate; no browser permission was widened. |
| Post-release enhancement | Measure longer memory growth and dependency/CORS recovery on representative physical hardware. | Current Chromium timing and existing window-stress regressions are diagnostic, not a hardware study. | Track after release feedback. |
| Post-release enhancement | Complete physical touch and screen-reader review. | Chromium viewport and automated accessibility checks cover a narrower scope. | Track after release feedback. |
| Explicitly deferred infrastructure | Multi-user sync, social discovery, a managed asset CDN, arbitrary Node execution, OS shell, and a VS Code extension host. | [Parity matrix](../parity/codepen-2.md). | Deferred by scope. |

## Acceptance to close

- Unit tests, typecheck, full browser suite and production build pass.
- Main branch CI passes and the exact PR #30 merge is deployed to Vercel production.
- Production replay checks project creation, editor/preview, Python starter, ZIP import conflict choices, Tailwind build, project ZIP download, and Project Options/Explorer interaction.
- The [friction register](real-world-friction-register.md) names each remaining gate and does not relabel unavailable environments as product defects.

Do not wait for hosted CodePen services, live AI credentials, physical assistive technology, or deferred infrastructure before closing the browser-native milestone. Keep those gates visible for later verification.
