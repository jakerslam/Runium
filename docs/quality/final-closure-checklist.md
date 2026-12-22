# Final quality closure checklist

Reviewed 2026-12-22. This checklist closes the browser-native Runium milestone at the scope supported by its local-first browser architecture.

| Class | Closure item | Evidence | Status |
| --- | --- | --- | --- |
| Release blocker | Preserve project source on portable ZIP export. | PR #26 is merged. Browser acceptance waits for the actual download, unpacks the archive, and checks `index.html`; export URL revocation now waits one second. | Code and release CI passed; Vercel reports successful deployment of `a885fe1`, and the live UI reports the same commit. |
| Release blocker | Keep Tailwind v4 build output debuggable. | PR #26 is merged. Inline source-map v3 URL, embedded authored CSS, decoded mapping check, and original source content are covered by unit/browser tests; the ready PR preview compiled arbitrary width and color utilities and contained an inline map. | Resolved for authored CSS sources in CI and preview. Exact class-token locations in HTML/TSX remain unavailable from the scanner API. |
| Professional usability defect | Avoid the Project Options popover trapping Explorer tasks. | PR #26 is merged; browser regression verifies Save dismisses the popover and the Explorer create menu then opens. | Code and browser acceptance passed; live deployment is verified at `a885fe1`. |
| Professional usability defect | Explain local-folder behavior when the browser lacks File System Access. | Controlled browser acceptance removes `showDirectoryPicker`, uses Connect local folder, and checks the actionable Upload Folder/ZIP fallback. | App fallback verified; current user browser cannot provide folder picker. |
| Professional usability defect | Keep ordinary JavaScript diagnostics free of TypeScript-only DOM errors. | Real portfolio ZIP replay showed false TS2339 DOM-property errors; PR #26 makes the language service honor `checkJs` and defaults to syntax/lint feedback for JavaScript. | Unit, typecheck, build and browser acceptance passed; release deployment is verified at `a885fe1`. |
| Professional usability defect | Make archive conflict choices understandable and recoverable. | Candidate adds per-path replace, skip and keep-both controls, explicit overwrite text, unchecked apply-to-remaining, safe focus, and cancellation before mutation. Unit and rendered browser checks cover mixed choices and batch application. | Candidate implementation passed targeted unit/browser checks; full CI and production replay are pending this change's release. |
| Competitive parity gap | Support browser-native compilation, source maps, package use, history and export. | [Parity matrix](../parity/codepen-2.md), compiler tests, browser acceptance and dogfood report. | Scoped parity is complete; hosted compiler breadth, arbitrary Node configuration and hosted services are partial or deferred. |
| Verification gap | Independently replay the exact candidate build on production. | Required evidence: merged SHA, successful CI, Vercel success, visible production SHA, and conflict import replay. | Baseline release `a885fe1` is deployed and visible. Candidate import conflict change is not yet merged or deployed. |
| Verification gap | Fresh review by a separate reviewer. | Existing candidate reviews are documented, but this continuation has not obtained a new independent reviewer. The production replay and ratings must not be called independent. | External reviewer gate; primary review will be recorded separately. |
| External authorization dependency | Verify real Vibe Code streaming with an authorized server-side provider secret. | Current UI and deterministic proposal flows work; no live provider response was represented as real. | External gate. |
| External verification dependency | Compare equivalent editing tasks in an authenticated CodePen editor. | Public CodePen documentation was reviewed; authenticated editor previously returned HTTP 403. | External gate; access controls were not bypassed. |
| External verification dependency | Continue the portfolio through local folder access in the connected browser session. | The session lacked `window.showDirectoryPicker`; its own file chooser is restricted. The portfolio ZIP was imported through Runium in a separate controlled Playwright UI replay. | Folder-picker access remains an environment gate; no browser permission was widened. |
| Post-release enhancement | Measure longer memory growth and dependency/CORS recovery on representative physical hardware. | Current Chromium timing and existing window-stress regressions are diagnostic, not a hardware study. | Track after release feedback. |
| Post-release enhancement | Complete physical touch and screen-reader review. | Chromium viewport and automated accessibility checks cover a narrower scope. | Track after release feedback. |
| Explicitly deferred infrastructure | Multi-user sync, social discovery, a managed asset CDN, arbitrary Node execution, OS shell, and a VS Code extension host. | [Parity matrix](../parity/codepen-2.md). | Deferred by scope. |

## Acceptance to close

- Unit tests, typecheck, full browser suite and production build pass.
- The existing baseline `a885fe1` has a successful Vercel status and is visible on the production alias. This candidate still needs passing CI, merge, and an exact-SHA production replay.
- Replay import conflict resolution, project creation, editor/preview, Tailwind build, project ZIP download, and Project Options/Explorer interaction against the candidate production build.
- The [friction register](real-world-friction-register.md) names each remaining gate and does not relabel unavailable environments as product defects.

Do not wait for hosted CodePen services, live AI credentials, physical assistive technology, or deferred infrastructure before closing the browser-native milestone. Keep those gates visible for later verification.
