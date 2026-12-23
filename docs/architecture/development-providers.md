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
