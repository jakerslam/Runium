# Runium authentication setup

Authentication is disabled by default. Local development works without any configuration. Use a dedicated, owner-controlled Runium Supabase project. Never reuse a developer's connected database. Creating paid infrastructure or enabling billing requires owner approval.

## Owner setup

1. Create or select the dedicated project and enable Google and GitHub providers in Supabase Auth. Configure each provider's OAuth application with the Supabase callback https://<project-ref>.supabase.co/auth/v1/callback. Store provider secrets in Supabase's provider settings only.
2. Use exact application callback URLs for environments you authorize. Production Vercel is https://runium.vercel.app/?runium_auth=callback. Local development can use http://localhost:5173/?runium_auth=callback and http://127.0.0.1:5173/?runium_auth=callback. GitHub Pages uses https://jakerslam.github.io/Runium/?runium_auth=callback. Add individual preview URLs only after approval. Configure the site URL and redirect allowlist without broad wildcards.
3. Set build-time VITE_RUNIUM_AUTH_URL to the dedicated project origin and VITE_RUNIUM_AUTH_PUBLISHABLE_KEY to its publishable key. Set VITE_RUNIUM_AUTH_ENABLED=true only in an authorized verification environment first. These values are public client configuration. Never put service-role keys, OAuth client secrets or user tokens in Vite variables.
4. Verify both providers, cancellation, refresh, sign-out, switching and offline recovery with authorized test accounts. Record the deployed build identity and results. Enable production only after security and provider verification. Rebuild after changing variables.
5. For GitHub Pages set the variables in the Pages build environment and retain the /Runium/ base path. Static hosting requires no server callback route because the callback uses the application root query string.

Google uses standard identity scopes. GitHub requests basic profile access and does not request repository scopes. Repository authorization remains separate. See [Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google), [GitHub setup](https://supabase.com/docs/guides/auth/social-login/auth-github), [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) and [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).

## Operations

If sign-in is unavailable, check the build-time flag, project URL, publishable key, provider enablement and exact redirect allowlist. An interrupted or expired code requires starting sign-in again in the same browser. Check network connectivity and provider rate limits. Do not share callback URLs or session tokens in logs.

Review [current Supabase usage limits](https://supabase.com/docs/guides/platform/manage-your-usage/monthly-active-users), [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) and [pricing](https://supabase.com/pricing) before launch. The free tier has usage and active-project limits. Monitor MAUs, storage, provider quotas and security updates. Social sign-in does not require a custom email delivery service. Future paid usage, additional infrastructure or email delivery requires owner approval.

As reviewed in December 2026, the published free allowance includes 50,000 monthly active users and 500 MB database storage per project, with limits on active free projects. Paid plans have separate included usage and overage pricing. Confirm current prices before enabling billing. PKCE exchanges and token refresh share the Auth token endpoint's per-IP rate limit. Check the project's configured limits and Google and GitHub OAuth quotas during rollout. Rate-limit responses should be retried with backoff by the operator or after the limit window.

Before enabling production, publish a private support contact for verified account deletion requests and document the operator's session revocation and deletion procedure. Never request OAuth tokens or identity documents in public issues.
