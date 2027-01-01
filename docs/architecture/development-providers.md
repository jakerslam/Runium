# Development provider boundaries

## Decision

Keep the browser compiler and preview independent. The browser provider reports only its supported capabilities. Authorized workspace and process capabilities use the contracts in `developmentProvider.ts`. Studio's synchronization and operation controls depend on those contracts. Native pairing, local tool discovery, filesystem location display and the loopback transport remain native-specific.

An operation has a caller-generated request ID. The private companion deduplicates an accepted request with the same parameters and rejects reuse with different parameters. A transport timeout leaves the outcome unknown. Reconnect and inspect the request ID before retrying with that same ID. Session state is scoped to the authorized project. Observations are applied in sequence so older polls cannot overwrite newer state.

## Boundaries

The native adapter owns authentication, transport, path checks and process ownership. The local service keeps request history in memory and limits it to 1,000 submissions per workspace. Restarting the service loses that history and requires reconciliation. The browser remains independently recoverable.

A future local container adapter could use the same workspace revisions and operation controls while owning container lifecycle and resource limits. A remote adapter could reuse these interfaces with opaque workspace identifiers, durable idempotency records, authenticated sessions, bounded output and reconnectable observations. Remote preview URLs require a separate access policy. Authentication, scheduling, storage, isolation, quotas, billing and service availability remain infrastructure responsibilities.

The test-only simulated provider exercises latency, disconnection, expired authorization, stale revisions, duplicate submissions, unsupported operations, resource limits and out-of-order observations. It has no hosted endpoint. This demonstrates contract properties, not a deployed cloud service.

## Limits

The current Studio controller retains native-specific pairing and tool UI. Browser preview inspection and compilation remain browser-specific. Native execution stays private and requires separate authorization. A remote implementation needs a durable operation ledger, explicit cancellation semantics, scoped credentials and preview security review.

## Workspace search, sessions and delivery evidence

Workspace search combines navigation metadata from the project catalog, local coordination tasks, Vibe thread titles, the existing settings index, and the last explicitly loaded GitHub pull request snapshot. It does not search source code or conversation bodies or query remote services. GitHub snapshot metadata is held in memory for this tab; selecting Local only clears it. A result opens its owning surface, where permissions and freshness still apply. The editor retains its own Quick Open and keyboard commands.

The optional Vibe overview groups existing threads by observed generation, interruption, linked task status and pending review. Unclassified threads are Recent. The overview does not create tasks or infer execution from an assignee. Thread and task references remain owned by their existing repositories. GitHub review handoffs require a matching linked local repository and a valid observed head SHA. They prepare a draft in Vibe; no message is sent automatically. The recipient must verify current source against the observed head.

Development Insights explicitly loads closed pull requests for the selected repository. The period covers the last 7, 30 or 90 UTC calendar days including today, across all branches. Merged count uses unique PR numbers with a merge timestamp in the window. Median time to merge is elapsed hours from creation to merge, excluding invalid durations. Daily counts use the UTC merge date. The provider examines at most 500 records sorted by update time; it marks the result partial unless it reaches the end or crosses the window boundary. GitHub rate limits and authorization failures are surfaced. A merge is not evidence of deployment or agent authorship.

Connection categories distinguish hosted models, local models, external coding agents and configured MCP tools. These are existing connection workflows; they do not grant access to a project or add managed third party connectors.

## Runtime recommendation prototype

The project runtime setting offers an advisory recommendation based on authored package scripts, workspace declarations and container configuration. It does not start a process, pair a companion, or grant filesystem access. A browser project remains usable when native execution is disabled. Dependencies alone do not imply a native runtime is necessary.

The browser runtime compiles supported frontend source inside the browser. The optional native companion runs approved operations with the user's OS permissions and is not a security sandbox. It is restricted to the experimental localhost gate and trusted disposable workspaces. A container provider is not implemented and requires separate isolation, network, resource and cleanup review. Browser feature detection alone does not establish a Node runtime or licensing rights.

Prototype verification on macOS, Node 24.22.1 covered the recommendation and existing provider tests (9 tests), native companion tests (16 tests) and TypeScript checking. A synthetic in-memory recommendation scan with 30 samples per size measured median/p95 milliseconds of 0.010/0.144 (100 files), 0.051/1.300 (1,000), 0.308/3.463 (5,000) and 0.671/1.196 (10,000). These are metadata scan timings and do not measure installation, compilation or runtime throughput. Existing native daily-driver evidence is in `docs/native-runtime/evidence/daily-driver-results.json`; that is a separate earlier run.
