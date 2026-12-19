# Runium

Runium is a standalone, browser-based development workspace extracted from Lycium Code Studio. It provides Simple and Advanced editing, isolated browser previews, project files and assets, compilation, diagnostics, local Git, tests, and portable exports.

## Local development

Requires Node.js 24 and pnpm 10 (Corepack supported).

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the Vite URL printed in the terminal. Run `corepack pnpm build` for a typechecked production build, `corepack pnpm preview` to serve it, and `corepack pnpm test` for unit tests.

The preparation script generates TypeScript library and worker assets under `public/code-studio`; these are generated locally, not committed. Serve the built directory with a static host that falls back to index.html for application routes. Configure Vite's base for subdirectory hosting and verify worker and asset URLs on that host.

## Boundaries

Projects are stored in the current browser's IndexedDB. Export a ZIP for backup and transfer; browser data may be evicted. Browser preview and package resolution do not provide a general Node.js process, npm installation or server hosting. Git operations are local or public HTTPS reads where browser CORS allows; authenticated remote writes are not supported.

The preview is sandboxed but is not an OS process boundary. Synchronous runaway preview code cannot reliably be interrupted. Tests and the limited JavaScript step debugger use disposable workers. Do not run untrusted code expecting server-grade isolation.

The former Lycium lecture handoff remains an optional local artifact contract for compatibility; standalone Runium does not publish to a deployed Lycium instance. The legacy `window.lyciumCodeStudio` agent API and storage keys are retained for compatibility. New projects remain portable via source/build ZIP export.

## Provenance

Extracted from protheuslabs/Lycium main at bcaeff01. Existing source attribution and vendored JS-Interpreter license and notices are in `src/runtime/vendor`. Lycium remains independently maintained; this repository does not depend on its packages.

## Version tracking

Every branch push creates an immutable `v<package-version>-build.<workflow-run-number>`
tag pointing to the pushed commit. The workflow also uploads a version manifest
with the full SHA. Reruns reuse the same tag; tags never trigger the workflow.
The app shows its version in the header. Local builds use `<package-version>-dev`
and the current Git SHA. Change `package.json` to advance the release baseline.
CI must have permission to create tags. Tags do not imply a production deployment.

### GitHub Releases

The push workflow runs tests and builds before publishing a prerelease for each
branch push. Releases include generated notes, a `runium-web.zip` production
bundle, the version manifest, and GitHub's automatic source archives. Tags
identify the exact pushed commit. Reruns replace the release assets for the same
version. Publishing requires Actions write permission for repository contents.
