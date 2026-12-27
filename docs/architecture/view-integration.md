# Development view integration

The three views share a project and its persistence authority. Add a view only
after the readiness gate and separate owner approval. The following map describes
existing integration points.

| Concern | Current integration |
| --- | --- |
| Navigation and visibility | `src/runtime/localProfile.ts` stores visible/default view preferences. `SettingsPage.tsx` edits them and `CodeStudioProjectControls.tsx` presents the selector. |
| Project and runtime | `CodeStudioWorkspace.tsx` owns the active project, file selection, preview, save state and shared operations. Project storage and lazy hydration preserve unopened bodies. |
| View surfaces | `CodeStudioPlayground.tsx` hosts Simple Dev; `DockableWorkbench.tsx` and the workspace panel renderer host Pro Dev; `CodeStudioVibeWorkspace.tsx` hosts Vibe Code. Shared editor, preview and terminal surfaces should remain authoritative. |
| Layout | Existing Simple Dev layout persistence and workbench layout storage retain per-project arrangements. Reconcile missing panels without deleting project data. |
| Theme and accessibility | Use `src/styles/tokens.css` and `src/runtime/themePreferences.ts`, labeled controls, focus management and reduced-motion rules. Preserve view accents. |
| Commands | Workspace command registration and Quick Open expose existing project operations. Test keyboard navigation and avoid duplicate implementations. |
| Connections | `RuniumAiConnections.tsx` and `useVibeConnections.ts` coordinate setup and session state. Credentials remain session scoped. |
| Agent and authorization | `runiumMcpWorkspace.ts` and `runiumMcpTools.ts` enforce project and permission checks. Proposals require review and revision checks. Native execution remains gated. |
| Validation | Unit tests colocated with services, Playwright cross-view and accessibility tests, file-size ratchet, build and version workflow. Check actual production identity in Settings → Application. |

A new view needs a clear independent workflow, project association, accessible
empty/onboarding states, persistence and recovery, coherent theme integration,
bounded permissions, regression tests and a real dogfood exercise. Do not
register a public view merely because its component exists.
