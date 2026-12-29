# Independent router and Runium

The router is a separately operated service. Runium remains the authority for projects, source revisions, proposal review and persistence. Existing direct providers and local development remain available. No router endpoint or public inference is enabled by this document.

## Proposed trust boundaries

Verify Supabase identity server-side, then exchange it for a short-lived, audience-bound router credential mapped to one tenant. Keep administrative credentials separate from inference credentials. Never accept a client-supplied tenant ID as proof of ownership. Scope connections, quotas, logs, caches and revocation to that tenant. Deny requests when ownership cannot be established.

Store provider credentials only on the server using authenticated encryption and a separately managed key. Require encryption on every write path, test key rotation and backups, and reject startup or writes when configuration is unsafe. Do not send credentials to preview frames or browser bundles. Existing fork hardening covers only central helper paths and is insufficient for production.

Free mode must use current provider-specific eligibility and explicit zero pricing for all billable dimensions. Reject unknown or stale pricing, paid fallback and paid plugins. Reserve quota atomically at the provider's actual account or organization scope, reconcile streams and failures, and never switch to another tenant's credentials. Do not store prompt contents for accounting.

## Runium workflow

Once validated, expose Runium Free AI in existing Vibe Code settings. Offer official OpenRouter PKCE linking where authorized and BYOK elsewhere. Use state, S256, short-lived server-side verifier storage and explicit consent. The official OpenRouter flow can issue a user-owned key, but the user can change the suggested spending limit. A key alone is not a free-only guarantee. Show provider data processing terms before transmitting source. Keep proposal review, revision validation, atomic application and undo unchanged.

Exhaustion must preserve the conversation and pending proposals. Show authorized alternatives and allow retry. Direct providers and local inference remain independently usable.

## Deployment and economics

Start with the upstream supported Node/container deployment and persistent SQLite volume for isolated evaluation. Vercel serverless storage is not a drop-in persistent SQLite deployment. Workers requires a different runtime and storage design. No paid infrastructure has been provisioned. Estimate hosting, storage, backups, traffic and monitoring with actual deployment sizing before owner approval. Provider free allocations do not cover these costs.

## Release gates

Verify two independent disposable tenants, malformed requests, revocation, concurrent quota reservations, no cross-account fallback or cache leakage, credential protection, streaming interruption, zero-cost enforcement and independent security review. Verify actual authorized inference and a Runium source proposal before activation. Track remaining work in RUN-14 and the Protheus AI Router project.
