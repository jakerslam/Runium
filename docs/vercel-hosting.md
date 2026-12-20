# Vercel hosting

Runium is linked to the `runium` Vercel project in team `jakerslam-3033`, using the GitHub repository `jakerslam/Runium` and Vite preset. The project reports SSO deployment protection for generated domains. No custom domain or paid services were added.

Build: `pnpm build`; output: `dist`; Node 24 LTS recommended. Vercel supplies `VERCEL_GIT_COMMIT_SHA` for version identification. The `api/git.ts` function requires Vercel Functions; static hosting alone is insufficient.

## Verification

Inspect the deployment in the Vercel dashboard for its ready state and commit SHA. Sign in through Vercel Authentication to test the protected deployment. Verify desktop and mobile editing, preview, workers, WASM, import/export and persistence, then test Git transport against a disposable authorized repository. Do not disable protection to run tests. No live authenticated Git push has been verified.

## Security and limits

The Git gateway restricts upstream to GitHub and uses no-store responses. Tokens transit the function and GitHub, never project storage. The in-memory rate limiter is per instance, not a global abuse control. Configure platform-level protection before broader use. Vercel documents 4.5 MB default request bodies and non-streamed responses; streamed responses are exempt from that response limit. The gateway retains its conservative 4 MiB cap. Larger request limits require paid-plan configuration; no upgrade is recommended here.

Sources: https://vercel.com/docs/functions/limitations and https://vercel.com/docs/functions/usage-and-pricing.

## Execution boundaries

Editing, compilation, linting, previews and local Git remain browser-native. Git smart HTTP is server-assisted. Package metadata and type resolution use existing public endpoints. Arbitrary server execution, package install scripts and persistent containers are deferred. Source transmission must be explicit.

## Cost planning

For an illustrative monthly workload of 20 gateway requests per active user, 0.5 seconds and 1 MiB transferred per request: 10 / 100 / 1,000 / 10,000 users imply 200 / 2,000 / 20,000 / 200,000 invocations and approximately 0.2 / 2 / 20 / 200 GiB transfer. These are projections, not measured usage. CPU and provisioned memory depend on actual runtime and concurrency. Check current Hobby allowances and eligibility before public or commercial use; no paid plan was enabled.
