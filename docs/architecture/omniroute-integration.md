# OmniRoute connection

Runium connects to an independent, private OmniRoute identity and usage gateway. Direct providers, local models and existing Vibe Code review workflows remain available.

## Configuration

Set `OMNIROUTE_GATEWAY_URL` to the gateway's HTTPS origin and `OMNIROUTE_RUNIUM_KEY` to a scoped application key in the server environment only. Loopback HTTP is accepted for local development. Configure Runium's existing Supabase authentication against the identity service trusted by the gateway. The gateway validates each user session independently. Do not put provider credentials or application keys in client environment variables.

Without these settings the connection remains unavailable. Users sign in, select OmniRoute in AI Connections and choose an available routing policy. Only policies returned by the gateway can be selected. Usage is fetched on demand for the signed-in user. The current adapter supports text streaming, with an output ceiling of 8,192 tokens. The gateway may reject requests exceeding a route's context or output limits.

## Verification and release

Run the focused tests in `src/runtime/omniRouteGateway.test.ts`, the type check and the full unit suite. These tests use simulated responses. No live provider inference or production account connection has been verified.

The independent OmniRoute repository contains the gateway, deployment instructions, authorization audit and release gates in `docs/protheus/integration-gateway.md`. Do not enable production until the operator verifies free-only dispatch, provider terms, quotas, private hosting, identity and privacy controls. Monetary enforcement, provider quota synchronization and retention controls require further work. No paid inference or infrastructure is configured by this change.
