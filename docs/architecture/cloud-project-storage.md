# Cloud project storage

## Boundary

Local IndexedDB remains authoritative for editing. No network operation is
required to edit, save or export. Cloud operations must be explicitly enabled
per project and authenticated separately from AI processing. No cloud service
is active in this implementation.

## Proposed remote authority

Use a random cloud project ID, an owner ID derived from a verified Supabase
session, a local association and immutable revision IDs. Names are never
identity. Store ownership, current revision, timestamps, reserved and
committed bytes, schema version and deletion state in Postgres. Enforce RLS
and server-side ownership on every operation. Keep private R2 objects under
an account-scoped namespace. Do not deduplicate across accounts.

A revision references a validated file inventory, explicit project settings,
parent revision and immutable object hashes. The local inventory primitive
hashes the exact UTF-8 file representation, including binary data URLs.
It rejects unloaded files, unsafe paths, duplicates, lossy text and excessive
sizes. It does not capture project settings, grant access or upload data.
Before backup, materialize a consistent local revision and build an explicit
metadata allowlist. Do not serialize project metadata wholesale. Review
secret-bearing files and settings with the user without silently dropping them.

## Commit and recovery

After authenticating and checking ownership, reserve quota atomically in
Postgres. Stage immutable objects, verify sizes and hashes on the server and
validate the complete manifest. Commit the current revision with a conditional
transaction against the expected remote revision. Use an idempotency key
bound to the operation and reject conflicting reuse. Acknowledge only after
the database commit. On failure retain the previous pointer and release or
expire reservations. R2 and Postgres do not share a transaction.

Restore only after owner verification and validation of every object, path,
size and schema. Default to a new local project ID and persist through the
existing IndexedDB transaction before acknowledging success. Never replace
a local project by name. Preserve local work on sign-out or failure.

## Later milestones

After independently verified backup and restore, add opt-in debounced sync
of durable local revisions. Track last synchronized and current remote
revision separately. Reject concurrent updates until explicitly resolved.
Reuse existing diff tools for comparisons. Preserve Git state without
automatically committing or pushing. Bounded history and conservative
reference-aware garbage collection require separate retention acceptance.
Never delete the only recoverable revision.

Use short-lived scoped access, server-only secrets, bounded requests and
concurrency, durable quota reservations and privacy-conscious logs. Never
expose credentials to preview frames. Disable operations on authentication
failure or unavailable quota storage. Audit account switching, deletion,
expired reservations and cross-account access before public activation.
