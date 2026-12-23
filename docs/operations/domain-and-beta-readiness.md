# Domain and beta readiness

## Domain checklist

No domain was purchased and DNS was not changed.

1. Confirm ownership and add `runium.io` to the Vercel project. Use the exact DNS records Vercel supplies. Verify HTTPS and choose a canonical host and redirect policy.
2. Update canonical metadata, sitemap, Open Graph links and documentation only after ownership and routing are confirmed. Validate existing shared project links and embedded URLs.
3. Add the new origin to the companion allowlist and verify HTTPS loopback permissions. Review GitHub OAuth callbacks, provider CORS, feedback same-origin validation and any deployment environment settings.
4. Browser storage is origin-bound. Existing projects at `runium.vercel.app` will not appear at `runium.io`. Keep the old origin available for user-controlled export. Export source ZIPs and full project backups where supported, import on the new origin, verify file counts and previews, and retain the original until the user confirms recovery. Credentials and local folder permissions may need reconnection. Avoid automatic deletion or silent cross-origin transfer.
5. Test redirects, project creation, export/import, provider connectivity, feedback, mobile views and MCP before changing the primary URL.

## Beta decision

A small invite-only developer trial is reasonable after feedback delivery is restored. Broad paid search is premature. The public app rendered the three desktop views and the two mobile views. Feedback is discoverable in the shared header. The production feedback endpoint returned HTTP 503 on the release verification submission. No private issue or notification was received. The private inbox exists and is private.

The owner must set the scoped server-only `RUNIUM_FEEDBACK_GITHUB_TOKEN` in the Vercel production environment and redeploy. Follow [feedback setup](../feedback/README.md). Submit one marked test through the UI, confirm the private issue and notification workflow, and check notification preferences. Never expose the token.

Before wider outreach verify first preview, source ZIP export, backup restoration, browser storage limits, mobile interactions and clear disclosures of runtime boundaries. Browser-local projects depend on the browser profile. Users should keep backups. Local MCP requires a companion and browser permission. Provider usage and billing depend on the selected provider.

## Measurement

Start with voluntary feedback and a count of five consistent external users. If the owner elects to add analytics, collect aggregate page visits, project creation, first successful preview, returning sessions and feedback counts with short retention and clear disclosure. Do not collect source, prompts, credentials or project names. Define returning sessions using a consented, short-lived identifier and avoid fingerprinting.

## Campaign III verification

The Getting started guide is available from Project Options and the project starter screen. It explains browser storage, source ownership, exports, provider billing, MCP pairing and runtime limits. A genuine mobile production feedback submission returned HTTP 503. No private issue or notification could be verified. The owner must configure the scoped server-side token in Vercel and redeploy before an invite-only beta is considered ready. Follow the private feedback setup guide and verify a marked issue and notification. No DNS changes or outreach were performed.
