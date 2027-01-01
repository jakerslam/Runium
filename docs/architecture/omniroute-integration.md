# OmniRoute connection

Runium connects to an independent, private OmniRoute identity and usage gateway. Direct providers, local models and existing Vibe Code review workflows remain available.

## Configuration

Set `OMNIROUTE_GATEWAY_URL` to the gateway's HTTPS origin and `OMNIROUTE_RUNIUM_KEY` to a scoped application key in the server environment only. Loopback HTTP is accepted for local development. Configure Runium's existing Supabase authentication against the identity service trusted by the gateway. The gateway validates each user session independently. Do not put provider credentials or application keys in client environment variables.

Without these settings the connection remains unavailable. Users sign in, select OmniRoute in AI Connections and choose an available routing policy. Only policies returned by the gateway can be selected. Usage is fetched on demand for the signed-in user. The adapter requests text streaming and lets the gateway choose its configured output limit. The gateway may reject requests exceeding a route's context or output limits.

The connection picker checks the gateway's authenticated readiness endpoint when opened. It hides OmniRoute when the gateway is unreachable, the application key is rejected, or no route is enabled. Readiness reports configured eligibility, not a successful live provider request.

## Verification and release

Run the focused tests in `src/runtime/omniRouteGateway.test.ts`, the type check and the full unit suite. These tests use simulated responses. No live provider inference or production account connection has been verified.

The independent OmniRoute repository contains the gateway, deployment instructions and release gates in `docs/protheus/production-readiness.md`. Do not enable production until the operator verifies free-only dispatch, provider terms, quotas, private hosting, identity and privacy controls. Zero-cost reservation and retention controls exist, while provider quota synchronization and live billing verification remain open. No paid inference or infrastructure is configured by this change.

## Local integration check

Start an authorized loopback gateway and configure the Runium development server with the two server variables above. For the OmniRoute repository's `tests/protheus/local-gateway-fixture.mjs`, use its documented local engine configuration. This fixture uses synthetic identity and disposable storage and must never be deployed. The following check sends one real inference request through the local Runium server and gateway. Supply the test user's token through the environment and keep it out of shell history for real accounts.

```sh
RUNIUM_TEST_OMNIROUTE=1 RUNIUM_TEST_URL=http://127.0.0.1:43132 \
  RUNIUM_TEST_USER_TOKEN="$LOCAL_TEST_USER_TOKEN" node scripts/check-omniroute-local.mjs
```

The check verifies model discovery, streamed text, completion, reported usage and a recorded request. It accepts loopback origins only. It does not establish production readiness or verify a real account identity. In the local fixture with pinned OmniRoute and `qwen3.5:4b`, the observed response was `READY`, with 307 input tokens and 1 output token. A separate browser session used synthetic authentication and the actual Vibe Code UI to connect, review and apply two small source proposals. An expense tracker proposal was also generated and applied. Its legacy `localStorage` code could not complete the preview workflow. The sandbox requires awaited `runiumPreviewStorage` writes for durable saves. A follow-up adaptation and persistence after refresh remain unverified. Model-generated JSON and code vary between runs, and longer proposals can exceed the 55-second request timeout.

[Local browser evidence](../quality/evidence/omniroute/tracker-preview-storage-error.png) shows the generated tracker and the preview error with synthetic identity. The prompt now recommends the existing durable preview storage API. This guidance has unit coverage; a successful generated tracker persistence replay is still unverified.
