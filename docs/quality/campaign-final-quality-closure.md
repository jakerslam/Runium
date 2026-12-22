# Final quality closure campaign

**Date:** 2026-12-22
**Repository:** Runium
**Release state:** PR #26 is merged and its CI and GitHub Pages publication passed. The exact merge commit is not on the Vercel production alias: Vercel reported a 24-hour deployment rate limit. The ready PR preview was verified; production replay remains blocked until Vercel accepts a deployment.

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
See [campaign performance](campaign-performance.md) for two built-preview samples and stress metrics. They are diagnostic samples and do not measure physical devices, assistive technology, or long-session worker/WASM memory.

## External gates and recommendation

The authenticated CodePen editor previously returned HTTP 403. Live Vibe Code generation remains gated on an authorized server-side credential. Physical touch and screen-reader checks need real devices/assistive technology. The connected browser session lacks `showDirectoryPicker`; a controlled Playwright ZIP import succeeded through Runium without changing browser permissions. A new independent reviewer has not reviewed the deployed build in this continuation.

The browser-native release candidate is merged. Its release workflow and Pages deployment passed, and its Vercel PR preview is ready. The Vercel check for merge commit `aacb9f7e717807603b40a66332f55c29b989995d` failed with “Deployment rate limited — retry in 24 hours”; the public production bundle still identifies `fb03a66`. Close this milestone after Vercel deploys the merge commit and the critical export, compiler and popover workflows replay against that production build. See R10 in the [friction register](real-world-friction-register.md). Keep live AI, direct CodePen comparison, physical accessibility and other infrastructure as explicit verification gates or deferrals; they are not evidence of a defect in the bounded browser runtime.

The [finite checklist](final-closure-checklist.md) classifies each remaining item. The [friction register](real-world-friction-register.md) records reproduction, impact, root cause, fix, regression coverage and current status.
