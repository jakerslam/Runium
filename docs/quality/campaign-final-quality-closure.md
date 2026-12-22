# Final quality closure campaign

**Date:** 2026-12-22
**Repository:** Runium
**Release state:** PRs #26–#31 are merged. Vercel and GitHub Pages serve main merge `080cec3`; the main release workflow passed. Production replay passed for rename, Stop Preview, ZIP import conflict choices, the unedited Python starter/runtime suite, and Runium self-import/edit.

## What changed

- Tailwind v4 build mode now uses Tailwind’s public compiler source-map output, serializes source-map v3, embeds authored CSS content, and enforces the existing 4 MiB output boundary. The map covers authored CSS; detected HTML/TSX class candidates still have no source offsets.
- Project source ZIP downloads defer object-URL revocation so the browser can read the Blob.
- Project Options and Publish popovers dismiss on outside pointer input. The handler preserves interactions with portaled template selects and dialogs.
- JavaScript type diagnostics now honor `checkJs` from the project config and default off for plain `.js` files. Portfolio dogfood exposed false TypeScript DOM-property errors; its imported project now has a clean Problems panel.
- ZIP import conflicts now offer path-specific Replace, Keep existing, and Keep both choices, with optional apply-to-remaining and cancellation before mutation (PR #30; R9).
- New Python projects now start with real source line breaks rather than literal `\\n` sequences (PR #30; R14).
- Project rename now uses the accessible Runium dialog with a clear title and field label instead of a native browser prompt (PR #31).
- Playwright defaults to two workers after the higher-concurrency run timed out under local browser/WASM load.
- README, parity/compiler notes, dogfood, closure checklist, friction register and a screenshot-backed engineering case study are updated.
- The separate local portfolio’s category filter now hides its corresponding case-study details, announces result counts, and supports direct case-study hashes. Its changes are committed locally as `8515cda`; the local archive passes ZIP integrity checking.

## Dogfood and validation

- The React + TypeScript Market Lens project used multiple components, starter packages, persistent filters, Tailwind v4 build CSS and a 375px no-overflow preview. The data and heuristic estimates are labeled as sample material.
- The portfolio loopback replay checked 1440px/390px, all 4 projects, category counts and a direct `#hexland` route. A controlled Playwright replay also imported the archive through the visible Runium UI, loaded local assets and checked filtering. The connected CUA browser’s folder picker and file chooser remain unavailable; no browser permission was changed.
- Unit tests: **322 passed across 73 files** on the PR #30 and PR #31 release workflows.
- Typecheck: passed on both release workflows and the local rename candidate.
- Browser acceptance: PR #30 release **103 passed, 1 skipped**; PR #31 release **104 passed, 1 skipped**. The skip is the credential-gated GitHub remote workflow.
- Production build: passed after the correction, with existing module externalization, mixed static/dynamic import and large-chunk warnings.
- Production replay: public bundle reports `a885fe1` (the only tree changes from PR #26 merge `aacb9f7` are documentation). Project ZIP export and Project Options/Explorer dismissal each passed once. The visible Tailwind build and rebuild smoke passed seven consecutive reruns after one initial stale-preview result; see R11.
- Stop Preview regression: the auto-run effect previously undid a user stop after the debounce. PR #28 fixes it; production replay passed 3/3 against `1c15289`, 1/1 against `7d21fa8`, and again against `080cec3` (R12).
See [campaign performance](campaign-performance.md) for two built-preview samples and stress metrics. They are diagnostic samples and do not measure physical devices, assistive technology, or long-session worker/WASM memory.

## External gates and recommendation

The authenticated CodePen editor previously returned HTTP 403. Live Vibe Code generation remains gated on an authorized server-side credential. Physical touch and screen-reader checks need real devices/assistive technology. The connected browser session lacks `showDirectoryPicker`; a controlled Playwright ZIP import succeeded through Runium without changing browser permissions. Independent reviewers checked import-conflict semantics, cancellation, dialog accessibility, and security boundaries; this is not a full-product assistive-technology review.

Vercel initially rate-limited merge `aacb9f7`, but later main deployments resolved it. Current main merge `080cec3` is live; production ZIP export and Project Options dismissal passed, Tailwind rebuild passed seven consecutive reruns after one initial stale-preview result, and Stop Preview/auto-run passed again on the current production bundle. PR #30's ZIP conflict, Python starter and self-import flows passed against `1260987` and were rechecked on `080cec3`. The PR #31 rename flow passed on `080cec3`. R10 is resolved, R11 records the unreproduced replay, and R12 is fixed and production-verified. Keep live AI, direct CodePen comparison, physical accessibility, and other infrastructure as explicit verification gates or deferrals.

The [finite checklist](final-closure-checklist.md) classifies each remaining item. The [friction register](real-world-friction-register.md) records reproduction, impact, root cause, fix, regression coverage and current status.
