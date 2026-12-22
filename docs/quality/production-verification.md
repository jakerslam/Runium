# Production verification report

**Reviewed:** 2026-12-22

**Application:** [Runium](https://runium.vercel.app/)

## Current baseline after PR #33

[PR #33](https://github.com/jakerslam/Runium/pull/33) merged as `917d5a814377d73f41efbcd8b5783343055000e7`. Its [main release workflow](https://github.com/jakerslam/Runium/actions/runs/51104701236) and [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/51104698485) passed. GitHub reports Vercel deployment [6p1qxSH9NXRscmBd1ZeKFgZYAhyL](https://vercel.com/jakerslam-3033/runium/6p1qxSH9NXRscmBd1ZeKFgZYAhyL) as successful; a fresh rendered production browser tab visibly reported the full SHA `917d5a814377d73f41efbcd8b5783343055000e7` and version marker `917d5a8`.

PR #33 CI evidence: 331 unit tests across 74 files, typecheck and production build passed, 106 browser tests passed and one credential-gated GitHub test was skipped. `corepack pnpm audit --prod` reported no known vulnerabilities. The Vibe generation workflow uses deterministic fixtures; this does not verify a live model provider. The Website Starter and sitemap candidate in `docs/parity/browser-native-ceiling.md` is newer than this deployment and must not be described as live until its own exact-SHA replay passes.

## Ceiling-audit candidate verification

On the isolated `codex/browser-native-ceiling` candidate, all 334 unit tests across 75 files pass, typecheck and the production build pass, and `corepack pnpm audit --prod` reports no known vulnerabilities. Playwright passes 107 tests with one credential-gated skip, including the focused Website Starter/source ZIP/build ZIP/sitemap workflow (1/1). The full suite used a dedicated local port to avoid overlapping dev-server sessions. Workspace stress measured 153 interactions, 50 view switches at 72 ms p50 / 120 ms p95, 20 Dockview operations at 226 ms p50 / 230 ms p95, and zero page errors; a 2,000-line edit pasted to visible paint in 50.4 ms. These are local Chromium samples, not device guarantees. Merge, release workflow, Vercel exact-SHA deployment, and production UI replay remain pending.

## Final production release through PR #31

[PR #26](https://github.com/jakerslam/Runium/pull/26) merged at `aacb9f7e717807603b40a66332f55c29b989995d`. Its [version and release workflow](https://github.com/jakerslam/Runium/actions/runs/50993104391) and [GitHub Pages deployment](https://github.com/jakerslam/Runium/actions/runs/50993102749) passed. The initial Vercel check failed with “Deployment rate limited — retry in 24 hours.” A docs-only follow-up, [PR #27](https://github.com/jakerslam/Runium/pull/27), merged as `a885fe15718e067b01fcf56fe3f73050b9bd913b`; its [release workflow](https://github.com/jakerslam/Runium/actions/runs/51069063905), [Pages deployment](https://github.com/jakerslam/Runium/actions/runs/51069061057) and [Vercel deployment](https://vercel.com/jakerslam-3033/runium/5NEFwqwLL4uwxh4PMS7w5KJzf1Rw) passed. The diff from `aacb9f7` to `a885fe1` is documentation-only.

The public `https://runium.vercel.app/` bundle reported `a885fe1` for the PR #26 application tree. Production replay: `workspace.spec.ts` passed project ZIP export (1/1) and Project Options dismissal (1/1). `tailwind-acceptance.spec.ts` compiled and rebuilt arbitrary width/color utilities seven consecutive times after one initial result retained the prior preview for five seconds. The ready PR #26 preview also emitted an inline source map. See R10 (resolved) and R11 in the [friction register](real-world-friction-register.md).

PR #28 merged the R12 Stop Preview correction as `1c15289f19bce2c405fd656418f8c7eceb1ea0b7`; the regression passed 3/3 against that production deployment. PR #29 then merged as `7d21fa8dcf224d4d419ccf080e84cf99f6520bfe`; Vercel and GitHub Pages reported successful deployment, and the Stop Preview regression passed 1/1 against the current production alias.

PR #30 adds path-specific archive conflict decisions, GitHub feedback forms, and a valid Python starter. It merged to main as `126098786915af7c97b119e005fc126bb4ac99ed`; its [Version and release workflow](https://github.com/jakerslam/Runium/actions/runs/51089286136), [GitHub Pages deployment](https://github.com/jakerslam/Runium/actions/runs/51089280775), and Vercel production deployment passed. Production browser replay passed for ZIP conflict choice/cancellation (1/1), the Python runtime and curriculum suite (1/1), Stop Preview (1/1), and Runium self-import/edit (1/1).

PR #31 polished project rename using an accessible Runium dialog rather than a native browser prompt. It merged as `080cec3a4bce0e7238eaae9ef1c683833cf913d9`; its [Version and release workflow](https://github.com/jakerslam/Runium/actions/runs/51090966271), Vercel preview, and GitGuardian checks passed. The exact main merge is live: its [Version and release workflow](https://github.com/jakerslam/Runium/actions/runs/51092315242), [GitHub Pages deployment](https://github.com/jakerslam/Runium/actions/runs/51092311679), and [Vercel deployment](https://vercel.com/jakerslam-3033/runium/CZKKAwqYqPNjm6e4rCwNnRZztvMi) passed.

Production browser replay against `https://runium.vercel.app/` at `080cec3` passed: rename dialog and Stop Preview (2/2), ZIP conflict choice/cancellation (1/1), Python runtime and curriculum suite with the unedited starter (1/1), and Runium self-import/edit (1/1). The Stop Preview result confirms the preview remains stopped after clicking Stop until the user explicitly runs it. The production Python suite reported cold run 2364 ms, warm plot 1875 ms, pandas 1915 ms, scientific packages 3391 ms, and scikit-learn 2386 ms in this run; these are one-run diagnostics, not device benchmarks.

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
