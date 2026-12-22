# Production verification report

**Reviewed:** 2026-12-22

**Application:** [Runium](https://runium.vercel.app/)

## Latest release: PR #28

[PR #28](https://github.com/jakerslam/Runium/pull/28) merged at `1c15289f19bce2c405fd656418f8c7eceb1ea0b7`. Its [Vercel deployment](https://vercel.com/jakerslam-3033/runium/82ztG2nqwRiQ9Z3yyfCEFwNu9GxE) and [GitHub Pages workflow](https://github.com/jakerslam/Runium/actions/runs/51074441684) passed. The public production bundle reports the exact merged SHA `1c15289`.

The public `https://runium.vercel.app/` bundle reports `1c15289`. Production replay: `workspace.spec.ts` passed project ZIP export (1/1) and Project Options dismissal (1/1). `tailwind-acceptance.spec.ts` compiled and rebuilt arbitrary width/color utilities seven consecutive times after one initial result retained the prior preview for five seconds. The new Stop Preview regression passed 3/3 locally and 3/3 against production. The PR #26 preview emitted an inline source map. R10 is resolved; R11 records the unreproduced replay and R12 the production-verified fix.

The PR #28 fix keeps the preview stopped through a pending auto-run timer and source edits. Explicit Run resumes it, and later edits auto-run while live. The production test passed 3/3.

**Release** [PR #21](https://github.com/jakerslam/Runium/pull/21) merged as `c24d5ee1fd221d70fb990c31fe0ebb0d0b6ea364`.

## Release evidence

| Gate | Result |
| --- | --- |
| Local checks | 312 unit tests across 72 files, TypeScript check and build passed. Development browser suite passed 92 tests with one credential-gated GitHub test skipped. |
| PR checks | [Release workflow](https://github.com/jakerslam/Runium/actions/runs/50929281950), Vercel preview and GitGuardian passed for the final PR head. |
| Main release | [Version and release](https://github.com/jakerslam/Runium/actions/runs/50930484032) passed unit tests, browser acceptance, archive build and publication. [v0.1.0-build.201](https://github.com/jakerslam/Runium/releases/tag/v0.1.0-build.201) contains `runium-web.zip` and version metadata. |
| Repository Pages | [Main Pages workflow](https://github.com/jakerslam/Runium/actions/runs/50930483557) built and deployed the repository site. |
| Vercel | GitHub reported a successful Vercel deployment for the merged SHA. The [deployment](https://vercel.com/jakerslam-3033/runium/5QyHs7nPVYXuzkHzLzkzfzQ3rhW8) serves the public alias with `index-DK2Mh3iP.js`. |
| Rendered production | **54/54** supported browser checks passed against the public alias. These cover editing and preview, mobile sizing, project recovery, workbench and terminal, Vibe controls, formatter UI and diagnostics, accessibility and window management. |
| Local built preview | 55/55 selected checks passed against the local build before the final CI fixes. The live suite excluded the source-module formatter harness, which imports Vite's `/src` transform. It passed in development and CI. |
| Vibe provider | The live `/api/vibe` endpoint returned `configured: false`. The browser test covers the unavailable-provider UI with a fixture. Deterministic fixtures cover streamed proposals and recovery. Live generation remains unverified without an authorized server key. |

## User-owned GitHub Pages publication

A disposable repository received a Runium publication and a second publication after restoring the original project identity in the local test fixture. The first commit was `042a5b55a6cf116ec98472b924658cdfd4507207`. The second was `fa67bc06c0052ac97cd41df3b09e84a613564f22` and names the first as its parent. GitHub's [second Pages build](https://github.com/jakerslam/runium-final-campaign-smoke-20261221/actions/runs/50935401072) succeeded and its latest build API reported the second commit as built.

The published [root](https://jakerslam.github.io/runium-final-campaign-smoke-20261221/) and nested route returned HTTP 200 and rendered the expected headings and image in Chromium. The binary asset returned 68 bytes with SHA-256 `431ced6916a2a21a156e38701afe55bbd7f88969fbbfc56d7fe099d47f265460`, matching the manifest. The branch contained the two HTML pages, image and Runium manifest. The local fixture retained the original project ID and deployment lineage. Ownership rejection and other failure cases remain covered by unit tests.

GitHub denied repository deletion because the CLI grant lacks `delete_repo`. Pages deactivation also returned HTTP 422. The disposable repository was archived successfully. Its public site and repository may remain accessible until an administrator deletes the repository.

## Limits

The production replay used one Chromium worker. It does not establish physical touch or screen reader usability, live AI generation, or authenticated CodePen parity. The built app still has large deferred compiler and WASM assets and build warnings for browser externalization and chunk sizes.
