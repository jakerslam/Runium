# Account identity

Runium remains local-first. A browser profile owns device-local projects, Git history, preferences and conversations. Signing in never uploads or migrates these records. A shared browser profile is not a security boundary between people. Use separate browser profiles for private local work.

## Identity boundaries

The optional Runium account uses the verified Supabase Auth user ID. Names and provider metadata are presentation only. Git commit authors, repository grants, AI credentials, connected application databases, companion pairing and MCP authorization remain independent. The dedicated Runium Auth project must never be a developer's connected application database.

Supabase Auth provides OAuth with PKCE, session refresh and sign-out. The client loads lazily when a session exists or sign-in is requested. It verifies the user with the auth service before displaying a verified identity. Offline or failed verification leaves local work available and account identity unverified. Session tokens live in the host browser's origin storage; provider tokens are removed from persisted session data. Treat host-origin script execution as a session compromise.

The device association stores only a local profile ID and a verified account ID. The user explicitly chooses association in Settings. It replaces the previous device association without changing the local profile. Profile import and export remain independent and exclude account sessions. Switching accounts never applies another account's preferences or uploads work. There is no account-private project store today.

## Security and future work

Auth is not authorization. Future remote services must validate tokens and enforce ownership server-side with least privilege and row-level security where applicable. Never trust client owner IDs or editable metadata. Agent ownership and workspace membership require separate server-side grants. No remote agent messaging or synchronization is enabled.

PKCE and the maintained SDK handle code exchange and provider state. Redirects use the application origin and base path, and the return fragment is allowlisted. Authenticated previews remain sandboxed without same-origin access; no session is passed through preview messages. A malicious host-origin script or compromised dependency can still steal browser sessions. Maintain dependency updates, restrictive deployment security headers and careful message validation. Account switching clears displayed identity before revalidation. Local sign-out waits for any pending exchange before revoking the local session.

Provider linking follows Supabase's supported verified-identity behavior. Runium does not merge identities by email or expose manual linking. Distinct provider accounts may remain distinct. See [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking).

## Privacy and deletion

The auth provider and Supabase process identity information needed for sign-in, including provider ID, email and basic profile where supplied. Runium displays a name and provider list. The browser stores the session and optional association. Local profile fields and projects stay local. No account analytics or source collection is added.

For deletion, contact the deployment owner through the project's private support channel. Request private identity verification and explicit confirmation before the owner revokes sessions and deletes the Supabase Auth user. Never post tokens or personal data in a public issue. Previously issued access tokens may remain valid until expiry. Deleting an account does not delete browser projects or disconnect repository and agent grants. Sign out locally and remove browser data separately if desired.

## Threats

PKCE and exact redirect allowlists mitigate code interception and redirect abuse. SDK verification and generation checks prevent stale UI identity from becoming authority. Sandboxing limits authored scripts. Future server data needs cross-account denial tests, token revocation policy and independently authenticated agent identities. Association is a local preference and grants no privileges.

## Roadmap

1. Optional accounts and device association.
2. Account profiles with server-side ownership.
3. Opt-in preference synchronization.
4. Account-owned agent identities.
5. Optional project backups.
6. Explicit project synchronization.
7. Remote agent messaging.
8. Multi-user workspaces.
9. Further connected capabilities based on demand.

Each stage requires separate consent, authorization design and security acceptance.
