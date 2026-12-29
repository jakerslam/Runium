# Cloud Foundation research

## Baseline and readiness

The existing shared project model is persisted in IndexedDB. File bodies may
be lazy-loaded, and local revision tracking uses an in-memory WeakMap. The
local snapshot store already hashes bodies. Git metadata and local history
have separate durability boundaries. Supabase Auth is optional and public
profiles are opt-in. The existing migration does not establish private cloud
ownership. Vercel remains the frontend host.

On 2026-12-29 the connected Cloudflare account was reachable. Listing R2
buckets returned HTTP 403, code 10042, “Please enable R2 through the Cloudflare
Dashboard.” The subscriptions read was also denied for missing permissions.
No R2 subscription, bucket, Worker, billing setting or DNS change was made.
Cloudflare requires a checkout step to enable R2. Confirm operating costs and
account eligibility with the owner before enabling it. The connected account
alone does not establish billing eligibility.

## Provider comparison

- [R2 pricing](https://developers.cloudflare.com/r2/pricing/) includes 10
  GB-month Standard storage, 1 million Class A and 10 million Class B operations
  monthly. Internet egress is free. Published Standard rates are $4.50/million
  Class A and $0.36/million Class B. Storage is $0.015/GB-month for existing
  subscriptions until March 15, 2027. New subscriptions from January 1, 2027
  use $0.0185/GB-month. Check current rates before provisioning.
- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
  list 100,000 free requests/day. CPU and request body limits also apply.
  [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
  and [secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
  describe separate execution costs and secret bindings.
- [R2 limits](https://developers.cloudflare.com/r2/platform/limits/) include
  5 GiB single-part uploads and 4.995 TiB multipart uploads. Worker request
  limits are separate. [Presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
  grant bearer access to one operation and object until expiry. Prefer
  Worker-mediated access initially. [R2 consistency](https://developers.cloudflare.com/r2/reference/consistency/)
  covers object operations, not transactions with Postgres.
- [Supabase Storage](https://supabase.com/docs/guides/storage/pricing) integrates
  with existing authentication and RLS, but shares storage and egress quotas.
  [Free egress](https://supabase.com/docs/guides/platform/manage-your-usage/egress)
  is 5 GB uncached plus 5 GB cached. It reduces operational components and
  remains a viable alternative if R2 activation is not approved.
- [Vercel Blob](https://vercel.com/storage/blob) offers private stores and
  client uploads. Function, transfer and operation usage must be included.
  [Private storage guide](https://vercel.com/docs/vercel-blob/private-storage)
  describes authenticated access. Existing hosting does not imply a Blob store.

## Cost model

At 250 MB per fully used account, 5, 25 and 100 accounts need approximately
1.25, 6.25 and 25 GB before retained revisions, staging and overhead. At
$0.0185/GB-month, 15 GB beyond the 10 GB allowance is about $0.28/month before
billing-unit rounding. Add operations, Worker execution, Supabase database
and auth usage, and any other account usage. Free allowances are shared and
not spending caps. A backup of 1,000 distinct files can require at least 1,000
writes plus verification reads; incremental deduplication reduces this.
No paid resources were provisioned.

## Decision

Prefer private R2 with Supabase ownership metadata if enabled and approved.
Use immutable account-scoped objects and a transactional metadata pointer.
The initial implementation is a local file-inventory primitive only. No cloud
endpoint, UI activation or uploads are enabled. Reassess Supabase Storage if
R2 cannot be enabled under acceptable operating constraints.

Review [R2 setup](https://developers.cloudflare.com/r2/get-started/),
[rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/),
[Turnstile](https://developers.cloudflare.com/turnstile/) and
[observability](https://developers.cloudflare.com/workers/observability/)
before deployment. Apply challenges only for demonstrated abuse.

The connected Supabase project named Runium reported healthy. This confirms
project availability only, not authorization or readiness for cloud storage.
The existing Lycium project was not modified.
