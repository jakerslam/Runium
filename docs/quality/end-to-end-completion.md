# End-to-end completion replay

Baseline: 4439b2f (0.33.0). Production workspace smoke passed on runium.vercel.app for view switching, preview, local save/reload, connection dialog and provider catalog. This did not exercise live inference or native execution.

## Task and friction

A scoped Runium source change fixes static import discovery for TypeScript generic arrow functions. The JSX parser was enabled for .ts files, making `<T>(value: T) => value` ambiguous and causing the entire import scan to return no dependencies.

The browser and authorized MCP companion applied the source change and regression test to a disposable scoped import and exported both files. The host then unpacked the archive, ran the two tests, type checking and the production build successfully. This host transition means the task is not fully Runium-native.

The replay reproduced two blockers. The browser test worker cannot load @babel/parser, and the scoped import has no Git HEAD. Its reported build completion is only a browser compilation result. The replay now exits unsuccessfully when tests or Git operations fail. Native lifecycle and live GitHub publication remain unverified.

## Gates

| Gate | Status | Evidence |
| --- | --- | --- |
| G1 | Partial | Previous snapshot and frozen install evidence; integrated native lifecycle not replayed. |
| G2 | Unverified | Scoped publication requires live GitHub authorization and review. |
| G3 | Failed | Scoped task reached export; stage failed because HEAD was absent. |
| G4 | Unverified | No additional fully native tasks. |
| G5 | Blocked | No authorized provider credential supplied for live coding inference. |
| G6 | Partial | Personal onboarding implemented; live free eligibility and billing unverified. |
| G7 | Blocked | FreeAI inquiries INQ-000195 and INQ-000208 await authorization; shared inference remains disabled. |
| G8 | Unverified | Multi-page React redesign not completed. |
| G9 | Unverified | Structured operations implemented; no live model-driven visual session. |
| G10 | Unverified | No matched provider token measurements. |
| G11 | Partial | Production workspace smoke passed; exact current deployment identity should be checked separately. |
| G12 | Partial | Clean local browser workspace tested; authenticated clean-account journey not verified. |
| G13 | Unverified | Independent user testing and security review outstanding. |

## Scorecard

One source task attempted, zero completed entirely through Runium (0/1). One browser/MCP edit and export succeeded. Host tools applied the archive and ran tests, type checking and build. No live inference, token savings or completed visual redesign is claimed.

For live inference, create a personal key using the [provider setup guide](personal-provider-owner-actions.md), enter it in AI Connections and approve a disposable coding request after reviewing billing and privacy. Do not share the key in chat. For native lifecycle verification, authorize a trusted checkout in the local experimental companion and use the native workspace controls. A scoped snapshot has no Git history.
