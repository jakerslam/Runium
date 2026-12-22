# Final quality closure checklist

Reviewed 2026-12-22. This checklist closes the browser-native Runium milestone at the scope supported by its local-first browser architecture.

| Class | Closure item | Evidence | Status |
| --- | --- | --- | --- |
| Release blocker | Preserve project source on portable ZIP export. | PR #26 is merged. Browser acceptance waits for the actual download, unpacks the archive, and checks `index.html`; deployed production export passed. | Resolved in production. |
| Release blocker | Keep Tailwind v4 build output debuggable. | PR #26 is merged. Inline source-map v3 URL, embedded authored CSS, decoded mapping check, and original source content are covered by unit/browser tests; its preview emitted an inline map, and production compiled and rebuilt arbitrary width/color utilities. | Resolved for CSS sources. Exact class-token locations in HTML/TSX remain unavailable from the scanner API. One production replay was transiently stale before seven consecutive passes; see R11. |
| Professional usability defect | Avoid the Project Options popover trapping Explorer tasks. | PR #26 is merged; production replay verified the popover closes on Save and the Explorer create menu opens. | Resolved in production. |
| Professional usability defect | Keep a stopped preview stopped until the user runs it. | Dogfood reproduced an auto-run effect that resumed the preview after the debounce; the local correction and browser regression verify stop persistence through source edits, explicit Run, and active auto-run. | Local browser regression passed; merge and production replay pending (R12). |
| Professional usability defect | Explain local-folder behavior when the browser lacks File System Access. | Controlled browser acceptance removes `showDirectoryPicker`, uses Connect local folder, and checks the actionable Upload Folder/ZIP fallback. | App fallback verified; current user browser cannot provide folder picker. |
| Professional usability defect | Keep ordinary JavaScript diagnostics free of TypeScript-only DOM errors. | Real portfolio ZIP replay showed false TS2339 DOM-property errors; PR #26 makes the language service honor `checkJs` and defaults to syntax/lint feedback for JavaScript. | Unit, typecheck, build and browser acceptance passed; the same app tree is deployed to production. |
| Post-release enhancement | Make archive conflict choices easy to understand. | Import into a fresh project requires choosing between replacing the starter entry, skipping collisions, or keeping both. | Safe text prompt remains; a button-based choice is tracked as post-release polish. |
| Competitive parity gap | Support browser-native compilation, source maps, package use, history and export. | [Parity matrix](../parity/codepen-2.md), compiler tests, browser acceptance and dogfood report. | Scoped parity is complete; hosted compiler breadth, arbitrary Node configuration and hosted services are partial or deferred. |
| Verification gap | Independently replay the exact merged build on production. | Required evidence: merged SHA, successful CI, Vercel READY deployment, visible production SHA and critical workflow replay. | PR #26 application tree is deployed as `a885fe1`; ZIP export, Project Options dismissal and Tailwind build/rebuild passed in production. The new Stop Preview correction is still local; keep this gate open until R12 is merged and replayed. |
| Verification gap | Fresh review by a separate reviewer. | Existing candidate reviews are documented, but this continuation has not obtained a new independent reviewer. The production replay and ratings must not be called independent. | External reviewer gate; primary review will be recorded separately. |
| External authorization dependency | Verify real Vibe Code streaming with an authorized server-side provider secret. | Current UI and deterministic proposal flows work; no live provider response was represented as real. | External gate. |
| External verification dependency | Compare equivalent editing tasks in an authenticated CodePen editor. | Public CodePen documentation was reviewed; authenticated editor previously returned HTTP 403. | External gate; access controls were not bypassed. |
| External verification dependency | Continue the portfolio through local folder access in the connected browser session. | The session lacked `window.showDirectoryPicker`; its own file chooser is restricted. The portfolio ZIP was imported through Runium in a separate controlled Playwright UI replay. | Folder-picker access remains an environment gate; no browser permission was widened. |
| Post-release enhancement | Measure longer memory growth and dependency/CORS recovery on representative physical hardware. | Current Chromium timing and existing window-stress regressions are diagnostic, not a hardware study. | Track after release feedback. |
| Post-release enhancement | Complete physical touch and screen-reader review. | Chromium viewport and automated accessibility checks cover a narrower scope. | Track after release feedback. |
| Explicitly deferred infrastructure | Multi-user sync, social discovery, a managed asset CDN, arbitrary Node execution, OS shell, and a VS Code extension host. | [Parity matrix](../parity/codepen-2.md). | Deferred by scope. |

## Acceptance to close

- Unit tests, typecheck, full browser suite and production build pass.
- Main branch CI passes and the PR #26 application tree is on Vercel production. The Stop Preview correction in R12 must also merge and pass production replay before this closure is complete.
- Production replay checks project creation, editor/preview, Tailwind build, project ZIP download, and Project Options/Explorer interaction.
- The [friction register](real-world-friction-register.md) names each remaining gate and does not relabel unavailable environments as product defects.

Do not wait for hosted CodePen services, live AI credentials, physical assistive technology, or deferred infrastructure before closing the browser-native milestone. Keep those gates visible for later verification.
