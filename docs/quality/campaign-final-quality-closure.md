# Final quality closure campaign

**Date:** 2026-12-22
**Repository:** Runium
**Release state:** PR #26 and its documentation follow-up PR #27 are merged. The PR #26 application tree is live in production as `a885fe1`. This report then found that Stop Preview auto-resumed after the debounce. That correction has since merged in PR #28 as `1c15289`; Vercel reports successful deployment, with rendered production replay pending.

This report predates PR #30, which closes the typed ZIP conflict prompt documented in R9. PR #30 has its own candidate CI and post-merge production replay gate in the current [closure checklist](final-closure-checklist.md). The Stop Preview correction from R12 is already in the `1c15289` production candidate and should be replayed with the import workflow.

## What changed

- Tailwind v4 build mode now uses Tailwind’s public compiler source-map output, serializes source-map v3, embeds authored CSS content, and enforces the existing 4 MiB output boundary. The map covers authored CSS; detected HTML/TSX class candidates still have no source offsets.
- Project source ZIP downloads defer object-URL revocation so the browser can read the Blob.
- Project Options and Publish popovers dismiss on outside pointer input. The handler preserves interactions with portaled template selects and dialogs.
- JavaScript type diagnostics now honor `checkJs` from the project config and default off for plain `.js` files. Portfolio dogfood exposed false TypeScript DOM-property errors; its imported project now has a clean Problems panel.
- At the time of this report, ZIP import conflict choices still used a text prompt. PR #30 replaces it with path-specific decisions; see R9 for candidate verification.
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
- Stop Preview regression: the auto-run effect previously undid a user stop after the debounce. PR #28 includes the fix and browser regression; the `1c15289` Vercel check passed. Rendered production replay is still required.
See [campaign performance](campaign-performance.md) for two built-preview samples and stress metrics. They are diagnostic samples and do not measure physical devices, assistive technology, or long-session worker/WASM memory.

## External gates and recommendation

The authenticated CodePen editor previously returned HTTP 403. Live Vibe Code generation remains gated on an authorized server-side credential. Physical touch and screen-reader checks need real devices/assistive technology. The connected browser session lacks `showDirectoryPicker`; a controlled Playwright ZIP import succeeded through Runium without changing browser permissions. A new independent reviewer has not reviewed the deployed build in this continuation.

Vercel initially rate-limited merge `aacb9f7`, but the docs-only follow-up merge `a885fe1` deployed successfully and carries the same application tree. Production ZIP export and Project Options dismissal passed, and Tailwind preview rebuild passed seven consecutive reruns after one initial stale-preview result. R10 is resolved and R11 records the unreproduced replay. Dogfood then found R12: Stop Preview auto-resumed after 400 ms. Its correction is merged in PR #28 and deployed in `1c15289`; rendered production replay is still pending. PR #30 is the current import-conflict candidate. Keep live AI, direct CodePen comparison, physical accessibility and other infrastructure as explicit verification gates or deferrals.

The [finite checklist](final-closure-checklist.md) classifies each remaining item. The [friction register](real-world-friction-register.md) records reproduction, impact, root cause, fix, regression coverage and current status.
