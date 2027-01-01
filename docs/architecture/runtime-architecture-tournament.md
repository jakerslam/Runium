# Runtime architecture tournament

## Decision

Keep the browser compiler for instant frontend previews and the existing native
companion for explicitly authorized full-stack local work. Both use the same
project identity. The native provider is a private POSIX experiment, gated to
local development builds. It is not available on the hosted app. Its processes
run with the user's OS permissions and are **not** a container security boundary.
Cloud execution remains unimplemented and disabled.

This is a bounded decision based on the same nine-file task fixture, not a claim
that either provider supports every project. See the [measured results](../quality/evidence/runtime-architecture/).
The browser attempt blocked external requests and could not run the API-backed
task. The native Studio workflow installed dependencies, ran the API and Vite,
performed CRUD, edited frontend and backend, ran tests and build, restarted,
verified persistence and closed owned endpoints. Timings include UI automation
and use a warm package cache; they are not equivalent cold-start measurements.
Native installation and server readiness were observed in 2,910 ms and 4,433 ms
respectively on macOS arm64 with Node 24.22.1. Browser import took 1,708 ms;
its 10,184 ms observation included a deliberate ten-second wait.

## Candidates and acquisition

| Candidate | Evidence | Decision |
| --- | --- | --- |
| A: browser compiler | Existing esbuild WASM, local dependency graph and bounded cache; fixture imports, full-stack task unavailable offline. | Keep for browser-compatible source. |
| B: WebContainers | [API](https://developer.stackblitz.com/platform/api/webcontainer-api) supports Node in browser; [commercial licensing](https://webcontainers.io/enterprise) required for commercial production; [isolation headers](https://webcontainers.io/guides/configuring-headers) and [browser support](https://webcontainers.io/guides/browser-support) vary. Public core repository license does not grant API production rights. | No production integration. No commercial license or browser prototype was acquired; evaluate a permitted POC separately. |
| C: native companion | Existing authorized workspace and process operations. Actual local task replay passed; private POSIX host execution, explicit approval required. | Keep gated and improve recommendations. Windows and hosted execution unverified. |
| D: containers | [Dev Container specification](https://github.com/devcontainers/spec) is CC-BY-4.0; [Docker CLI](https://github.com/docker/cli) is Apache-2.0. Docker client present, daemon unavailable. | No container execution measured. Do not expose host socket or provision infrastructure. |
| E: hybrid | Combines A and C through existing project and provider boundaries. No additional process authority. | Recommended for the supported private scope. |

[esbuild](https://github.com/evanw/esbuild) is MIT and already used by the browser
compiler. Its WASM build is a compiler, not a Node server. Existing dependencies
and lockfile remain authoritative. Review upstream releases and license changes
before upgrading. No external runtime package was added.

## Evaluation and security gates

Weights for the next expanded tournament are compatibility 25%, isolation 20%,
performance 15%, integration 10%, onboarding 10%, operating cost 10%,
maintenance/licensing 5%, mobile 5%. No aggregate is published for candidates
without measured comparable workloads. Isolation and explicit authorization are
hard gates. Browser previews retain opaque sandbox origins. Native execution
requires pairing, workspace authorization, reviewed operations and revocation.
It runs with host permissions. No public arbitrary-code endpoint is enabled.
Container isolation, network policy, secret handling and cleanup require their
own review before any implementation.

## Integration

`DevelopmentProvider` declares capabilities and status. The existing
`AuthorizedDevelopmentProvider` extends this with workspace and process
operations. Browser compilation stays in its current service. Recommendations
are advisory and never pair, install or execute. Keep project source authoritative,
require revision checks before synchronization, and retain recovery copies.
Do not imply that the browser has a terminal or that a local provider is
available on a hosted deployment. Future providers need conformance tests for
cancellation, ordered output, recovery and secret isolation.

## Remaining work

Measure cold installs separately, test additional equivalent workloads and
platforms, and verify physical mobile behavior. A browser-hosted Node POC and
container isolation benchmark remain outstanding. Independent security approval
is required for public native activation. See [native architecture](../native-runtime/architecture.md)
and [cloud readiness](cloud-runtime-readiness.md).
