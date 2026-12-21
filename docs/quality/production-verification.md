# Production verification report

**Reviewed:** 2026-12-21
**Application:** `https://runium.vercel.app/`
**Release candidate:** `codex/final-release-consolidation` (six commits ahead of `origin/main`, plus the uncommitted integration fixes and updated evidence recorded here)

## Status

Production verification is **not complete** at this checkpoint. The Vercel alias returned HTTP 200 but served the older `/assets/index-C5OLEaGD.js` bundle when last checked. The local release candidate was not yet merged to `main`, so that HTTP response is not evidence for this candidate. A production-compatible browser subset now passes against the built local `dist`; this is useful release evidence but does not establish a hosted deployment.

| Gate | Evidence | Result |
| --- | --- | --- |
| Current `main` CI and release | GitHub Actions succeeded for historical main SHA `2bf3cc2537bae4de28f0f22cbc749a5132b0b507` (Version and release; Pages workflow). | Passed for that SHA; does not cover this candidate. |
| Candidate local build | `npm run build` passed in 28.34s, transforming 4,182 modules. Existing browser `vm`/`fs` externalization, mixed static/dynamic imports, and large chunk warnings remain. | Passed. |
| Candidate local browser suite | Development E2E: 92 passed, 1 credential-gated GitHub integration test skipped. | Passed for covered development workflows. |
| Candidate unit and type checks | Vitest: 312 passed across 72 files; TypeScript `tsc --noEmit` passed. | Passed. |
| Candidate production-preview browser suite | Supported built-app suite: **55 passed** against final `dist` in 1.9 minutes. It covers accessibility, workbench/product identity, formatter and diagnostics, mobile sizing, static deep routes, project recovery/templates, compiler interactions, and window management. | Passed for the selected built-app coverage. Fourteen dev-only source-injection harness cases still need a production-compatible harness before claiming full-suite production parity. |
| GitHub Pages publication through Runium | Runium rendered the imported smoke project and verified root/nested preview routes plus a binary image. The first live publish attempt stopped because GitHub reported the disposable repository was empty. No `gh-pages` commit was created. | Blocked pending fresh GitHub authorization. |
| Vercel deployment of candidate SHA | Current alias still served an older asset at last check. GitHub had previously reported the Vercel daily deployment rate limit. | Not deployed or rendered for candidate. |
| Live Vibe Code provider | Browser E2E verified unavailable-provider messaging and disabled send. No authorized server-side provider key was configured. | Gated; no live generation claimed. |

## Rendered production checks required after merge

1. Confirm Vercel's production branch and deployment trigger point to the merged `main` SHA.
2. Verify the production deployment reports the exact merged SHA and is ready; a `READY` marker or HTTP 200 alone is insufficient.
3. Fetch the production HTML and confirm its asset manifest differs from the historical bundle above and matches the candidate build.
4. Open the public Runium site and replay the critical user paths: Simple edit/preview, Advanced sidebar and terminal, Vibe model selector and provider state, left-opening Project Options popup, formatter review/apply/undo, mobile workspace sizing, and project backup/recovery.
5. Record rendered results and any remaining deployment or provider gate before calling the release production-verified.

The full production-preview suite is not represented as all-pass: its fourteen source-module harness cases depend on Vite's `/src` transform and are not present in the static build. They passed in the full development browser run. The 55-test built-app subset separately exercised the shipped UI and formatter/compiler assets. A hosted run against Vercel remains required after merge.

## Release fields to finalize

| Item | Final value |
| --- | --- |
| Pull request | Pending fresh GitHub authorization |
| Merge commit | Pending |
| GitHub release/workflow | Pending candidate merge |
| Vercel deployment URL and exact SHA | Pending |
| Rendered production browser result | Pending |
| GitHub Pages smoke project result | Pending fresh GitHub authorization |
