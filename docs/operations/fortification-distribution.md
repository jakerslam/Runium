# Distribution guidance

## First project

Open Runium and create a project using the Vanilla HTML starter for a working preview without installing tools or creating an account. Edit the HTML, CSS or JavaScript and run the preview. Export source ZIP for a portable source copy or use the workspace backup in Library Settings for recovery. The Python starter runs supported Python in the browser kernel.

Simple Dev is the starting point for web editing. Advanced Dev exposes workspace tools on desktop. Vibe Code requires a configured model connection for direct chat. External agents connect through the local MCP companion and continue their conversation in their own client.

## Feature setup

- Browser packages are limited to the supported browser runtime and its package resolver. Arbitrary host processes and OS package installation require the experimental private native companion.
- Git supports the workspace's browser Git tools. Public repository import is available in Library Import. Private access requires configuring the supported Git connection in Studio.
- API model connections use the user's own provider credentials. A chat subscription does not necessarily include API access. Provider usage may incur charges under that provider's terms.
- Local AI requires a compatible local inference endpoint and an available model. Connection and model availability depend on the user's machine.
- External MCP agents require the private companion, explicit workspace authorization and a compatible external client. Native execution remains disabled in public production.
- Browser storage is tied to the browser profile and origin. Keep a downloaded workspace backup and verify restoration before changing origins.

## Feedback and beta gate

The production feedback endpoint returned HTTP 503 for a non-submitting configuration probe. The handler returns this response before validation when `RUNIUM_FEEDBACK_GITHUB_TOKEN` is absent. The expected destination, `jakerslam/runium-beta-feedback`, was verified private. The owner must configure a scoped server-only token with issue access in the Vercel production environment and redeploy. Submit one clearly marked synthetic report through the UI, then verify its private issue and notification preferences. No credential was retrieved and no issue or notification was created by this probe.

Keep external beta invitations on hold until delivery is verified. The initial audience is frontend developers who want a browser-local web workspace with fast previews and portable source. Start with a small voluntary group and direct observation. Collect no source, filenames, project names, prompts, credentials or identifying telemetry. Any future aggregate event collection requires a separate consent and retention decision.

## Domain

Follow [the domain checklist](domain-and-beta-readiness.md). Keep the old origin available for user-controlled exports and imports. No DNS, domain purchase, outreach or analytics changes were made.
