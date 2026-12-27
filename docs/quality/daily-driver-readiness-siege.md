# Daily driver readiness

## Release assessment

Private beta readiness remains **conditional**. The changes here improve worker synchronization, search, connection review and native process cleanup. They do not establish full lazy workspace hydration or live hosted-provider and external-client compatibility. Independent onboarding and repository administration remain owner-controlled. Native execution remains disabled in production.

## Outstanding-work register

| Requirement | Status | Evidence or next boundary |
| --- | --- | --- |
| Project metadata before bodies | Supported subset | Studio displays the canonical read-only file tree during loading. Editing still waits for full hydration. See [hydration design](lazy-project-hydration.md). |
| Per-file lazy hydration and bounded content cache | Incomplete | Editable projects still contain all bodies. Implement explicit catalog, per-project revisions, safe backup and deletion before changing persistence semantics. |
| Incremental persistence and migration | Existing supported subset | Canonical records and separate file bodies remain compatible. Existing conflict protection is retained. Catalog reads no longer rely on a stale localStorage index. |
| Language synchronization | Verified subset | Worker receives initial files followed by changed files, removals and ordering changes. Repeated queries reuse the language service snapshot. Export-name parsing is cached by content. Full initial synchronization still loads source. |
| Search | Verified subset | Literal search runs in a cancellable worker with incremental file transfers; results return file IDs. Regex remains time-limited. Cached per-file matches are invalidated on edits. |
| Explorer and binary assets | Existing supported subset | Existing pagination and binary handling remain in place. No new virtualization or binary storage migration was introduced. |
| Secure connections and provider handling | Supported subset | [Connection review and external prerequisites](daily-driver-connectivity.md). No live provider account, OAuth registration or external coding client was authorized. |
| Native runtime | Supported experimental subset | [Security readiness](../native-runtime/security-readiness.md) and [verification](../native-runtime/verification.md). Trusted macOS replay passed; production gate stays closed. |
| Self development | Supported subset | [Dogfood evidence](daily-driver-dogfood.md) and [UI checkpoints](evidence/daily-driver/). Full tracked source import, edit and reload were exercised. |
| Agent tool comparison | Supported subset | Reproducible benchmark cases and runner in `benchmarks/daily-driver/` and `scripts/benchmark-agent-tools.mjs`. A smoke run is not evidence of model superiority. |
| Production verification | Release dependent | Production home and local project creation checked at https://runium.vercel.app/ in an isolated browser. The new changes require a deployment and commit-identity check after merge. |
| Independent onboarding | External | Use the existing beta guide with a fresh local project and optional model setup. No independent feedback was collected. |
| Branch protection | External | Repository administration is needed to enable protection. Do not bypass required checks. |

## Measurements

Run `node scripts/measure-daily-driver-sync.mjs` with Node 24. The [recorded measurements](../../benchmarks/daily-driver/sync-search.json) use synthetic source strings and in-process calculations. At 10,000 files the initial serialized delta was 11,904,486 bytes and a single-file change was 1,182 bytes. First literal search took 160.87 ms and the search after one edit took 10.11 ms. These are a single local sample, and exclude browser transport, rendering, IndexedDB and real repository workloads. The prior [storage matrix](../../benchmarks/finalization-storage/) remains the end-to-end baseline. Do not interpret the synthetic timings as UI latency.

## Validation and release

Run the unit suite, production build, native tests and the browser navigation/search regressions. The full repository UI replay is opt-in through `RUNIUM_DAILY_DRIVER=1`. Its recorded checkpoints include 20 instrumented actions and 51.6 seconds through restore. See the linked dogfood report for the environment and limits.

Release validation must check the merged commit in GitHub Actions and the Vercel deployment separately from GitHub Pages. Record the deployment identity and repeat project creation, import, editing, preview, persistence and connection-interface checks against the deployed release. Keep provider inference, OAuth and external-client checks open until authorized credentials and clients are available.

## First session

Open Runium, import a repository into a disposable project, open a source file in Pro Dev and edit it. Run the supported preview and reload to check persistence. Vibe Code can be configured with an available provider when desired. Review permissions before connecting an agent, and use Feedback to report a problem. Native execution is experimental and is unavailable in production.
