# Remaining closure queue

Items below remain after the final local browser and unit checks. The list separates release blockers from deliberately out-of-scope hosted-platform work.

| Priority | Gap | Concrete closure task | Dependency / reason |
| --- | --- | --- | --- |
| P0 | GitHub authorization and release path | Revoke the exposed GitHub CLI authorization, establish a fresh session, push the final-closure branch, create a PR, wait for required checks, merge it, and record the release SHA. | GitHub writes are paused until the exposed grant is revoked and authentication is fresh. |
| P0 | Vercel production deployment | Verify production branch and exact deployment SHA, deploy the merged release if the provider accepts it, then replay critical browser workflows on the public site. | The latest known alias served an older bundle; Vercel previously reported a daily deployment limit. |
| P0 | Live GitHub Pages workflow | Publish the isolated multi-page/binary-asset smoke project through Runium, configure Pages for its `gh-pages` branch if needed, verify provider status/commit/URL, redeploy atomically, inspect published routes and artifacts, then delete the disposable repo. | A test repository exists but is empty; the first UI publish attempt was stopped before writing a commit. |
| P1 | Live Vibe Code provider | With an authorized server-side API key, verify streaming, context, selected model, usage metadata, cancel/retry, stale proposal rejection, acceptance, checkpoint recovery, and cross-view edits. | No authorized provider secret was configured. Keep it out of client storage, exports and logs. |
| P1 | Production-preview harness boundary | Keep source-module injection tests in the development suite. The supported built-app subset is complete at 55/55. If full-suite parity is still needed, replace direct `/src` imports in the fourteen dev-only harness cases with a build-safe test seam while preserving their user-level assertions. | Those cases depend on Vite transforms and are not compatible with a built static host; the shipped UI subset has production-preview coverage. |
| P2 | Touch and assistive technology | Test workbench/pane selection and resizing on physical touch hardware, then run screen-reader checks for workbench panels, terminal output, sash values, dialogs and focus restoration. | Desktop Chromium and automated axe checks do not replace device or screen-reader testing. |
| P2 | Window management edge cases | Add a keyboard path for sash size adjustment, verify Float/Open in New Window recovery and popup denial, and dogfood long crowded layouts with many editor groups. | Current keyboard splitting and pointer resizing work; those narrower states have not been fully reviewed. |
| P2 | Direct CodePen comparison | When an authenticated CodePen account and plan are available, complete equivalent edit, processor, dependency, preview, asset, version and export tasks and record task-level differences. | The current parity matrix uses CodePen's public docs; account/PRO behavior is not hands-on verified. |
| Deferred | Hosted assets, social discovery and collaboration | Reopen only with a product and infrastructure decision for identity, storage, permissions, privacy, abuse controls and operated service costs. | Runium's local-first asset and project library deliberately do not claim CodePen-hosted CDN, profiles, feeds or multi-user collaboration. |
| Deferred | General Node processes and full VS Code compatibility | Keep the browser-safe compiler list and browser filesystem terminal boundary explicit; revisit only with a separate runtime/security architecture decision. | The current workspace is not a cloud container, full shell, extension host or arbitrary Node process environment. |

## Finished in the local candidate

- Native Vibe Code Model dropdown and left-aligned Project Options popup.
- Mobile workbench Dockview grid fills the available viewport.
- Terminal expands the shared sidebar to 520px while active and restores the previous width when another activity is selected.
- Formatter route and acceptance coverage for document/selection, save/paste, project review/apply, snapshots and diagnostics.
- Full development E2E run: 92 passed, 1 credential-gated GitHub test skipped; 312 unit tests passed; typecheck passed.

Release state and current deployment evidence are maintained in [production verification](production-verification.md).
