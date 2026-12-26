# Vibe Code craftsmanship

## Scope

Vibe Code remains a conversation-first view. The shared project bar and development selector retain their existing placement. The contextual row contains the conversation title and inspection controls. The conversation sidebar supports search, renaming, confirmed deletion, keyboard resizing and collapse. Its width and collapsed state are saved per project.

The composer accepts drafts while disconnected and requires a verified connection to send. Files are shared only after explicit selection. Drafts and pending proposals are isolated by project and conversation. Pending proposals remain subject to the existing review and stale-source checks. A pending proposal must be reviewed or rejected before another request is sent.

The Vibe workspace stays mounted after its first use when switching development views. An in-flight request can finish while Pro Dev or Simple Dev is visible. Preview and terminal inspection reuse the existing services. Closing an inspection surface retains its mounted state.

## Boundaries

The existing Vibe data model contains independent conversations. It does not associate those conversations with shared coordination tasks or independently configured agents. This campaign does not introduce a second task store or concurrent agent writes.

Live provider credentials were unavailable in this environment. Provider responses, failures and delayed requests in the browser tests use deterministic HTTP fixtures. They verify the UI and approval boundaries, including real project edits through the existing review controls. They do not establish live provider connectivity.

## Verification

Run the focused browser checks against a local development server.

```sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5291 pnpm exec playwright test e2e/vibe-craftsmanship.spec.ts e2e/vibe-composer-craft.spec.ts e2e/vibe-onboarding.spec.ts e2e/vibe-project-drafts.spec.ts e2e/mobile-vibe-controls.spec.ts
PLAYWRIGHT_BASE_URL=http://127.0.0.1:5291 pnpm exec playwright test e2e/vibe-performance.spec.ts
RUNIUM_VIBE_EVIDENCE=docs/quality/evidence/vibe-craftsmanship PLAYWRIGHT_BASE_URL=http://127.0.0.1:5291 pnpm exec playwright test e2e/vibe-visual-evidence.spec.ts --workers=1
```

The evidence directory contains rendered light and dark screenshots. The before images use the previous main-branch interface. The remaining images use the updated interface and deterministic responses. The change-review image shows the existing accept and reject approval controls. No separate approval workflow is simulated.

The performance test reports elapsed browser interaction times and attaches them to the test result. One local run measured 1,468 ms to open Vibe Code, 71 ms to render a 120-section fixture response, and 36–53 ms to activate inspection surfaces. These timings include test automation overhead and are not production latency guarantees.

## Release checks

Run `pnpm typecheck`, `pnpm test`, `pnpm check:health`, `node scripts/check-file-size.mjs` and `pnpm build`. Check the production deployment commit against the merged GitHub commit before declaring the changes deployed.
