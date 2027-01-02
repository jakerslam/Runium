# Native development completion evidence

Baseline: c513770 (v0.32.0). This is an incremental integration. The gates below describe the tested local build, not a verified production deployment.

| Gate | Status | Evidence and remaining work |
| --- | --- | --- |
| G1 | Partial | An isolated copy of the actual Runium checkout inventoried 3,332 files / 158,815,293 bytes. A native snapshot and subsequent inventory completed with 3,335 files including generated local files. The combined snapshot, inventory and pnpm policy validation took 16.7 seconds on this machine. The original was unchanged. Git metadata is excluded. |
| G2 | Partial | Runium's pnpm workspace inputs passed policy validation. A frozen pnpm install passed in a separate disposable checkout. The integrated native UI install, development server and build have not been replayed together. |
| G3 | Partial | Existing browser Git workflows remain available. Scoped snapshots can now review changes and create a new GitHub branch and pull request with explicit authorization, preserving the imported parent and rejecting a changed base. Mock transport tests cover scope, stale revisions and non-overwriting refs. Live publication from this UI remains unverified. |
| G4 | Unverified | No complete Runium-native task including commit, push, PR and hosted CI was demonstrated. Native task completion is 0/1 attempted in the previous self-host replay; no new full replay was completed here. |
| G5 | Partial | Floating and Vibe Code use the existing visual planner for supported authored HTML operations, with revision checks and review. Unit and browser regressions passed. Live model-generated proposals and rendered verification remain unverified. |
| G6 | Partial | Existing HTML document navigation and JSX source editing remain available. React Router route selection and rendering have not been implemented or verified. |
| G7 | Unverified | No complete multi-page redesign replay was performed. |
| G8 | Blocked | An authorized personal provider key and consent to send a disposable coding request are required. No live inference was attempted. |
| G9 | Blocked | Tenant-owned credential dispatch through OmniRoute remains unverified and disabled. |
| G10 | Blocked | Built-in shared inference remains disabled pending provider authorization, billing and security gates. |
| G11 | Unverified | No matched live-model token comparison was performed. No token savings are claimed. |
| G12 | Partial | Local type checking, production build and targeted Chromium tests passed. Hosted CI and deployment require verification for the integrated revision. |
| G13 | Unverified | Controlled external user testing and independent security review remain outstanding. |

## Verification

- Local full unit suite: 751 passed, 2 skipped before the final scoped-import and large-asset tests. Targeted follow-up tests passed.
- Chromium: 26 passed, 2 skipped across floating agent, Visual Dev and GitHub Git suites. This includes light and dark accessibility checks and narrow layouts.
- Local production build and TypeScript passed. Vite reports large chunks.
- Native checkout limits remain bounded at 10,000 files, 256 MiB total and 32 MiB per file. Browser uploads retain their smaller limits. Checkout copies exclude Git metadata and protected paths. They are not synchronized back to the original.
- Scoped dependency retrieval follows static relative imports and re-exports within the existing 500-file / 10 MiB budget. Dynamic imports, aliases and package resolution may need additional context. Retrieved dependency context is excluded from scoped publication.

## Task and tool transitions

The actual Runium checkout was inventoried and copied using the native runtime's workspace APIs from a host process. Policy validation and the frozen install were performed outside the Runium UI in disposable workspaces. Source changes and tests were made using host development tools. These transitions do not count as a fully Runium-native development task.

## Owner actions

Select a trusted canonical checkout using the companion's `--checkout` option, pair from the local experimental Runium instance and review the snapshot. Native programs run with operating-system permissions. For personal inference, follow [provider setup](personal-provider-owner-actions.md). Review billing and privacy before sending project context. Complete independent review and a live end-to-end replay before enabling shared inference or inviting external users.
