# Pre-launch infrastructure readiness

## Evidence and scope

Runium baseline 0.28.1, revision cdeb1d0. These checks cover local code and
read-only provider availability. No live inference, paid service, cloud upload
or deployment was enabled. This is not an independent security review.

## OmniRoute

The private gateway draft at 57d68afd95994724c77ada4271b272aba785bbf1
has an empty default route list. Its isolated gateway tests pass with simulated
identity and inference. They exercise SQLite reservations, account isolation,
revocation, admin access, fallback and time boundaries. These tests do not prove
provider billing or real inference. The upstream dependency install completed
with npm ci on Node 24.22.1 and npm 11.19.1. The native dependency check resolved
all 33 externalized packages.

Runium's proxy validates the gateway origin before advertising the provider,
using the same validation as request handling. Invalid URLs, missing keys and
non-loopback HTTP are unavailable. Focused regression tests cover these cases.

Before activation, verify provider terms, tenant-owned credentials and actual
dispatch-time zero-cost enforcement. Approval flags alone do not enforce
billing. Provider quota reconciliation, monetary enforcement, retention and
deletion, full administrative analytics and independent security review remain
open. Verify live identity, coding, streaming, cancellation and concurrent
accounts with an authorized provider before enabling any route. Keep routes
disabled until these gates pass.

## Cloud backup

A read-only Cloudflare R2 bucket-list request returned HTTP 403, code 10042,
with the message to enable R2 in the Cloudflare dashboard. No billing was
enabled and no bucket was created. The existing local inventory validates
paths, sizes and hashes. Remote backup and restore are not implemented or
verified. Local editing remains independent of cloud availability.

The next milestone requires approved provider activation, authenticated
ownership and RLS, atomic quota reservation, immutable object verification,
conditional revision commit and idempotent recovery. Restore into a new local
project after validating the complete manifest. Verify interrupted uploads,
account isolation, sign-out and reload before advertising backup. Automatic
sync remains out of scope until explicit backup and restore are verified.

## Release recommendation

Do not advertise built-in inference or cloud backup yet. These optional
capabilities can remain disabled while local development ships. Provider
authorization, infrastructure activation and independent security acceptance
require owner action. No live provider or production verification is claimed.
