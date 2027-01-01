# OmniRoute runtime build autopsy

## Evidence, 2026-12-31

The Protheus fork's evaluated base is 3.8.57 (`cbbc450ded22ccfa762631841afd35c2371a1ee3`). The isolated build checkout `/tmp/omniroute-infra-audit` was at `57d68afd95994724c77ada4271b272aba785bbf1`, including the private gateway. The fork has no GitHub release assets. Its upstream is [cheaper-inference/OmniRoute](https://github.com/cheaper-inference/OmniRoute).

- Node 24.22.1 / npm 11.19.1 installed 2,285 dependencies. The native dependency check resolved all 33 externalized packages, including the optional checks.
- The original Next.js 16.5.3 Turbopack build produced 289 warnings, including dynamic filesystem traces, and did not finish within the previous observation window. The webpack retry explicitly selected `OMNIROUTE_USE_TURBOPACK=0`, `OMNIROUTE_BUILD_MEMORY_MB=4096`, an isolated home and disabled telemetry. It reached “Creating an optimized production build” and was stopped at the 180-second watchdog. This establishes an incomplete build under the bounded environment, not a proven compiler defect or successful build. No final standalone artifact was verified.
- `node --test tests/protheus/gateway.test.mjs` passed 4/4 against disposable SQLite ledgers and simulated dispatch. Tests cover reservations, reconciliation, revocation, timezone windows, scoped usage, disabled routes and fallback. This does not verify actual inference or the full application build.

## Prebuilt alternatives

The [upstream release](https://github.com/cheaper-inference/OmniRoute/releases/tag/v3.8.56) reports desktop installers and source archives for 3.8.56. These are not a server artifact for the modified fork. The [upstream Docker guide](https://github.com/cheaper-inference/OmniRoute/blob/release/v3.8.57/docs/guides/DOCKER_GUIDE.md) and compose file identify `cheaperinference/omniroute`. Anonymous registry manifest inspection resolved `latest` to index `sha256:8ec985a2da33731839d8c19810cc19736aee9907ef3869800e167918c090aded`, with Linux arm64 and amd64 manifests. Compressed layers total approximately 534 MB and 537 MB respectively. The image identifies upstream as its source. The `3.8.57` and `v3.8.57` tags returned 404. No image was downloaded or run.

An upstream image may serve as an isolated inference-engine experiment after version, provenance, SBOM and vulnerability checks. It cannot establish that Protheus fork changes or the private gateway are included. Do not substitute it for the private gateway or enable a public dashboard. Pin a verified digest, restrict network and secrets, and independently review the engine-to-gateway boundary before any authorized provider test.

## Next verification gate

Run the fork build on an adequately sized isolated machine with recorded peak memory, disk use and a bounded watchdog. Verify the standalone artifact and run gateway integration against the exact build. Alternatively evaluate a pinned upstream engine with the separately built private gateway and explicit compatibility tests, keeping fork-only policies and credential storage under review. Live inference, cost enforcement, tenant isolation and deployment remain gated. No paid infrastructure, daemon or provider request was started during this inspection.
