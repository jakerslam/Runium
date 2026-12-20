# VS Code Lite Transition Roadmap

Prepared after the CodePen 2.0 browser-native parity campaign.

## 1. Existing VS Code-Like Capabilities
- Dockable multi-pane workbench (`DockableWorkbench.tsx`) with file explorer, project-wide search, problems panel, build output, terminal, and Git panel.
- CodeMirror 6 with multi-selection, Emmet, persistent editor preferences, and TypeScript language service diagnostics.
- Browser-native Git (`isomorphic-git` + `LightningFS`) with `/api/git` smart HTTP gateway.

## 2. Next Bounded Browser-Native Milestone
- **Virtual `node_modules` type-snapshot fetcher:** Automatically fetch `.d.ts` declarations for `esm.sh` packages into `browserTypeFiles`.
- **Browser-native linting workers:** Integrate ESLint / Stylelint in dedicated Web Workers with rule configuration and quick-fix actions.
- **Debugger & breakpoint maturity:** Connect source-mapped runtime stepping (`codeStudioStepper.worker.ts`) to editor gutter breakpoints.

## 3. Infrastructure-Dependent Milestone (Deferred)
- **WebContainer / Remote Runner:** Required for full Node.js builds (`vite build`, `vitest`, `playwright`), arbitrary npm lifecycle scripts, and SSR frameworks (Astro, Eleventy, Next.js).
