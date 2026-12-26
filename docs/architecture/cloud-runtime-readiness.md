# Cloud runtime readiness

## Current architecture

The three development views share project state and browser compilation. `src/runtime/developmentProvider.ts` defines capability discovery, authorized workspace operations, process operations, revision plans, and operation observations. The browser provider reports preview and workspace support without native process execution. The private native adapter owns pairing, loopback transport, local path validation and process lifecycle. Browser TypeScript analysis uses a worker and project document identities. AI model inference has a separate permission and connection boundary.

## Future remote adapter

An authenticated provider could implement workspace inspection, revision-based plans, synchronization, recovery, operation start/status/stop, and session status with opaque workspace IDs. Use durable request IDs and reject conflicting reuse. A timeout leaves the outcome unknown until reconciliation. Observations need monotonically increasing sequence numbers and reconnectable cursors. The current native request ledger is in memory and cannot provide durable remote idempotency.

Remote file updates need revision preconditions, explicit conflict resolution, atomic writes and recovery snapshots. Define the authoritative workspace before enabling synchronization. The current browser project representation stores binary data as data URLs and loads project contents eagerly in some paths. Large remote workspaces will need lazy content access and incremental transfers.

## Preview and security

Keep browser iframe sandboxing. A remote preview needs an authenticated, expiring endpoint scoped to the workspace, port and user session, with WebSocket support, network isolation and cleanup. Do not expose arbitrary ports. Remote execution requires tenant, process, filesystem and secret isolation, scoped credentials, authorization, audit logs, network policy, dependency review and resource limits. A local OS process does not provide those guarantees.

## Deferred

Hosted provisioning, containers, scheduling, billing, GPU allocation, cross-device sync and a cloud preview proxy are not implemented. Resource reporting and cost controls must be defined with a real provider. Native-specific pairing and tool discovery remain in the Studio controller. Extract further interfaces only when a working adapter requires them.
