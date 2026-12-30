# Home authentication and local onboarding

The invitation appears on a fresh load of the home overview after account initialization. It is dismissed for the current page lifecycle, including internal navigation. Direct workspace and project links do not show it. The existing Supabase OAuth implementation remains optional and no project data is uploaded by this flow.

## Verification

`e2e/home-authentication.spec.ts` covers reload, internal navigation, direct workspace access, keyboard focus and dismissal, mobile themes, verified and expired sessions, OAuth cancellation, and local project preservation across sign-in and sign-out. The configured browser tests use a disposable local Vite server and mocked Supabase responses. They do not establish live Google or GitHub OAuth availability.

The other home workflow tests explicitly dismiss the invitation before exercising their own workflows. Production configuration still requires the owner-controlled Supabase setup described in [authentication setup](../architecture/authentication-setup.md).

## Screenshots

Captured in Chromium from the rendered local app. The configured examples use test configuration, not live provider credentials.

- [Configured desktop, light](evidence/home-authentication/configured-light-1440.png)
- [Configured mobile, dark](evidence/home-authentication/configured-dark-390.png)
- [Unconfigured desktop, light](evidence/home-authentication/light-1440.png)
- [Unconfigured desktop, dark](evidence/home-authentication/dark-1440.png)
- [Unconfigured mobile, light](evidence/home-authentication/light-390.png)
- [Unconfigured mobile, dark](evidence/home-authentication/dark-390.png)
