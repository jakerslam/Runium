# Final quality closure campaign

**Date:** 2026-12-22
**Repository:** Runium
**Release state:** PR #26, documentation follow-up PR #27 and Stop Preview fix PR #28 are merged. Vercel serves exact PR #28 merge `1c15289`; the production Stop Preview regression passed 3/3 and the GitHub Pages workflow passed.

## What changed

- Tailwind v4 build mode now uses Tailwind’s public compiler source-map output, serializes source-map v3, embeds authored CSS content, and enforces the existing 4 MiB output boundary. The map covers authored CSS; detected HTML/TSX class candidates still have no source offsets.
- Project source ZIP downloads defer object-URL revocation so the browser can read the Blob.
- Project Options and Publish popovers dismiss on outside pointer input. The handler preserves interactions with portaled template selects and dialogs.
- JavaScript type diagnostics now honor `checkJs` from the project config and default off for plain `.js` files. Portfolio dogfood exposed false TypeScript DOM-property errors; its imported project now has a clean Problems panel.
- ZIP import conflict choices still use a text prompt; choosing `replace` is the tested path when the blank starter and archive both contain `index.html`.
- Playwright defaults to two workers after the higher-concurrency run timed out under local browser/WASM load.
- README, parity/compiler notes, dogfood, closure checklist, friction register and a screenshot-backed engineering case study are updated.
- The separate local portfolio’s category filter now hides its corresponding case-study details, announces result counts, and supports direct case-study hashes. Its changes are committed locally as `8515cda`; the local archive passes ZIP integrity checking.

## Dogfood and validation

- The React + TypeScript Market Lens project used multiple components, starter packages, persistent filters, Tailwind v4 build CSS and a 375px no-overflow preview. The data and heuristic estimates are labeled as sample material.
- The portfolio loopback replay checked 1440px/390px, all 4 projects, category counts and a direct `#hexland` route. A controlled Playwright replay also imported the archive through the visible Runium UI, loaded local assets and checked filtering. The connected CUA browser’s folder picker and file chooser remain unavailable; no browser permission was changed.
- Unit tests: **320 passed across 73 files**.
- Typecheck: passed after the JavaScript diagnostics correction.
- Browser acceptance after the correction: **101 passed, 1 skipped**. The skip is the real GitHub remote workflow requiring credentials.
- Production build: passed after the correction, with existing module externalization, mixed static/dynamic import and large-chunk warnings.
- Production replay: public bundle reports `a885fe1` (the only tree changes from PR #26 merge `aacb9f7` are documentation). Project ZIP export and Project Options/Explorer dismissal each passed once. The visible Tailwind build and rebuild smoke passed seven consecutive reruns after one initial stale-preview result; see R11.
- Stop Preview regression: the auto-run effect previously undid a user stop after the debounce. PR #28 fixes it; the browser test passed 3/3 locally and 3/3 against the deployed `1c15289` production bundle. It keeps the preview stopped through a pending timer and source edits, resumes only on explicit Run, and confirms auto-run still follows later live edits (R12).
See [campaign performance](campaign-performance.md) for two built-preview samples and stress metrics. They are diagnostic samples and do not measure physical devices, assistive technology, or long-session worker/WASM memory.

## External gates and recommendation

The authenticated CodePen editor previously returned HTTP 403. Live Vibe Code generation remains gated on an authorized server-side credential. Physical touch and screen-reader checks need real devices/assistive technology. The connected browser session lacks `showDirectoryPicker`; a controlled Playwright ZIP import succeeded through Runium without changing browser permissions. A new independent reviewer has not reviewed the deployed build in this continuation.

Vercel initially rate-limited merge `aacb9f7`, but later main deployments resolved it. PR #28’s exact merge `1c15289` is live; production ZIP export and Project Options dismissal passed, Tailwind rebuild passed seven consecutive reruns after one initial stale-preview result, and Stop Preview/auto-run passed 3/3. R10 is resolved, R11 records the unreproduced replay, and R12 is fixed and production-verified. The browser-native quality closure is complete. Keep live AI, direct CodePen comparison, physical accessibility, independent review and other infrastructure as explicit verification gates or deferrals; they are not evidence of a defect in the bounded browser runtime.

The [finite checklist](final-closure-checklist.md) classifies each remaining item. The [friction register](real-world-friction-register.md) records reproduction, impact, root cause, fix, regression coverage and current status.
