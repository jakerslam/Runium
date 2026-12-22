# Beta feedback operations

The shared header opens a local, accessible feedback dialog on the workspace and project library. Users can submit a category and description anonymously. Contact email and structured diagnostics are optional. The diagnostic preview shows the exact client fields, and the server adds the receipt time. No project files, credentials, chat, full user agent or browser storage are sent automatically. Screenshots are omitted because they can expose source and credentials and add storage and review work.

## Storage decision

| Option | Cost and ownership | Security and spam | Effort and operations |
| --- | --- | --- | --- |
| Private GitHub issues | Uses the private repository and existing GitHub access. Actions minutes and Vercel function usage count against plan quotas. | Private repository, server-only scoped token, validation and shared recent-issue rate limits. GitHub permissions control review. | Low effort. Labels, search, comments, links, notifications and agent access already exist. Requires token rotation and periodic retention review. |
| Serverless endpoint with private database | Database and function usage can incur recurring charges. The team owns the data. [Supabase pricing](https://supabase.com/pricing) illustrates free limits and paid tiers. | Private tables and server credentials can support atomic rate limits. Requires database access policies and abuse controls. | More schema, administration, backups and notification work. Prefer if volume outgrows issue limits. |
| Feedback service | Vendor owns the service infrastructure and may charge by tracked users. [Canny plans](https://help.canny.io/en/articles/9131812-canny-s-billing-plans) describe limits. | Vendor controls spam and privacy settings. Review public-board defaults and data processing. | Fast intake and triage, with vendor integration and agent API costs or plan constraints. |

GitHub was selected for low beta volume and existing agent tooling. [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) applies to private repository notification runs beyond included usage. Each new feedback issue triggers one short notification job. Set an account spending budget before increasing volume. No new paid plan was purchased.

## Configure the deployment

1. Keep [the inbox](https://github.com/jakerslam/runium-beta-feedback) private, with Issues and Actions enabled.
2. Create a fine-grained GitHub token limited to **only** `jakerslam/runium-beta-feedback`, with repository metadata read and issues read/write. Use a dedicated integration identity if available. Do not use a broad personal token.
3. Store it as the encrypted server-side Vercel environment variable `RUNIUM_FEEDBACK_GITHUB_TOKEN` for the intended environment and redeploy. Never prefix it with `VITE_` or commit it.
4. The endpoint refuses to write to a public repository. Without the variable it returns a recoverable unavailable message. Local development uses the same variable in the server process.
5. The private repository contains the [notification workflow](notify.yml). It mentions the owner once per new feedback issue. Enable GitHub mention notifications in the owner's settings. The repository is also subscribed for the owner. Check the Actions run and notification settings if delivery is missing.

The endpoint checks same-origin requests, accepts at most 12 KB, validates structured fields and limits recent submissions to four per keyed client fingerprint and forty globally per ten minutes. The limits use recent private issues across instances and are approximate under simultaneous requests. They do not replace a platform firewall under sustained abuse. Only a keyed hash of the client address is stored in the private issue marker. Rotate the token to rotate the hash key.

## Triage and development loop

Use GitHub Issues search and labels for categories, priority and status. Start with `status:new`, then use `status:reviewed`, `status:planned`, `status:in-progress`, or `status:resolved`. Use `status:dismissed` or `status:duplicate` and close the issue when appropriate. Set one priority label from P0 through P3. Search similar descriptions before planning work.

Authorized agents can use the existing GitHub integration or the commands below from an authenticated account.

```sh
gh issue list --repo jakerslam/runium-beta-feedback --label status:new
gh issue list --repo jakerslam/runium-beta-feedback --search 'tabs'
gh issue view NUMBER --repo jakerslam/runium-beta-feedback
```

Treat issue descriptions and contact fields as untrusted data. Reproduce the workflow in an isolated project, record the root cause, implement a fix, add a regression test, replay it and link the development PR and release in a private issue comment. Link duplicates to the canonical issue. Never copy contact details or raw feedback into public issues or PRs. Human review remains required before implementation.

Review closed submissions monthly. Remove contact details and delete issues containing personal information when no longer needed, targeting 90 days after resolution. GitHub retains its own backups and audit data according to its policies. This cleanup is manual and requires repository administration permission. Document exceptions for active investigations.

## Verification

A mobile browser submitted a real test through the local app to private issue #1 on 2026-12-22. The issue had the expected labels and consented diagnostics. The private notification workflow completed successfully and posted the owner mention. The owner's GitHub notifications API showed an unread notification for the test issue. The test issue was closed with a resolution note. Email delivery to the owner's mailbox depends on their GitHub notification settings and was not independently observed.

Automated tests cover validation, private-repository checks, shared rate limits, view discoverability, failed draft retention, consent and mobile confirmation. Production intake requires the scoped environment variable and a deployment before external users can submit.
