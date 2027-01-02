# Runium self-host runtime evidence

## Baseline and scope

The replay used the tracked source archive of `4c631cbb97a5c529f46f28f9b825ec848ce7f288` in an isolated checkout. It did not include untracked files, installed dependencies, credentials, or the owner's local changes. See [the raw import result](evidence/self-host-runtime/import.json).

## Observed results

- Chromium imported the actual 115,668,703-byte archive in both full and source profiles: 3,297 files, entry `src/main.tsx`, 177,529,452 content characters. Full import took 3,319 ms; source import took 3,250 ms. Browser heap was approximately 364 MB at observation; this is not peak memory or a cross-device benchmark.
- The native workspace decoder rejected the imported paths with `Too many files.` Its 500-file limit runs before content decoding, so this check supplied empty content for each actual path. It does not demonstrate native execution or validate byte limits.
- The native package policy rejected the root workspace configuration with `Unsupported package-manager configuration: pnpm-workspace.yaml`. This is an explicit policy boundary; no installation was attempted.
- `npm run build` succeeded in the isolated checkout using the host Node 24.22.1 and the existing installed dependencies. Vite reported a 38.84 s build and large-chunk warnings. This is a host build, not a browser or native-provider build. No clean install was performed.

## Reproduce

With the repository dependencies and Playwright Chromium installed, run:

```sh
RUNIUM_IMPORT_REVISION=4c631cbb97a5c529f46f28f9b825ec848ce7f288 node scripts/benchmark-self-host-runtime.mjs
```

The benchmark creates a temporary Git archive, serves it only on loopback to the production importer in Chromium, checks native preflight and package policy, then removes the archive. The package policy check uses the current checkout's manifests. Set `RUNIUM_BENCH_REPORT` to a file path to save JSON. Timing and heap vary by machine.

## Limits and next steps

The browser import alone does not establish that the whole project runs inside the browser runtime. Native execution of the full repository remains blocked by the workspace count and package policy. Evaluate a scoped workspace strategy and explicit, reviewed pnpm workspace support before enabling native self-hosting; do not bypass the existing limits. Verify a clean install, actual native startup and a representative full-stack application before claiming native compatibility. This replay was performed by the implementing agent; independent review and physical-device performance remain unverified.
