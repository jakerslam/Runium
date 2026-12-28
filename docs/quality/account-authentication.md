# Account authentication quality report

## Scope

The baseline uses browser-local profiles and independent GitHub, AI, Supabase application and companion connections. Optional Runium Auth adds a separate lazy SDK and explicit device association. No source synchronization, account-private database, or remote agent authorization is introduced.

## Verification

See the evidence directory for test results and build identities. Unit tests exercise public configuration validation, callback cancellation, offline verification, association checks, token filtering and sign-out during an exchange. Browser tests cover guest sign-in dismissal, local profile editing and narrow light/dark layouts.

Real Google and GitHub OAuth, provider linking, cross-tab sessions and production enablement require a dedicated owner-controlled Supabase project and authorized test accounts. These are outstanding until configured and verified. Mocked tests do not establish provider compatibility. No production credentials were supplied or created.

## Security review

Independent review identified a sign-out race during callback exchange. The implementation now waits for the exchange before revocation and includes a regression test. Further provider and deployment verification remains necessary before enabling authentication publicly.

## Operations

The default build keeps authentication disabled. Guest startup performs no authentication network request. The SDK is loaded on demand. Supabase usage limits, OAuth provider quotas and project costs are documented in the setup guide. No paid resources were created.
