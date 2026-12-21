# Runium

Runium is a standalone, browser-based development workspace extracted from Lycium Code Studio. Simple Dev is a low-friction HTML/CSS/JavaScript playground, Advanced Dev is a multi-file IDE workbench, and Vibe Code is a project-aware prompt and change-review workspace. All three views share the same browser-local project files and isolated preview, with project files and assets, compilation, diagnostics, local Git, tests, and portable exports available as the work grows.

## Local development

Requires Node.js 24 and pnpm 10 (Corepack supported).

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the Vite URL printed in the terminal. Run `corepack pnpm build` for a typechecked production build, `corepack pnpm preview` to serve it, and `corepack pnpm test` for unit tests.

The preparation script generates TypeScript library and worker assets under `public/code-studio`; these are generated locally, not committed. Serve the built directory with a static host that falls back to index.html for application routes. Configure Vite's base for subdirectory hosting and verify worker and asset URLs on that host.

## Boundaries

Projects are stored in the current browser's IndexedDB. Export a ZIP for backup and transfer; browser data may be evicted. Browser preview and package resolution do not provide a general Node.js process, npm installation or server hosting. Git operations use local storage and the existing optional `/api/git` gateway for authenticated remotes; its serverless request/response ceiling is 4 MiB and it does not provide large-repository transport. Publishing uses the user's GitHub Pages repository and credentials. Runium does not host sites itself.

Tailwind has two project modes. Runtime Play CDN mode is convenient for experiments and uses Tailwind's development-only browser script. Build-time mode lazily loads Tailwind CSS v4 with the `tailwindcss-iso` browser/WASM scanner, generates CSS from project files, and exports that CSS without the Play CDN. It supports Tailwind's detected utilities, responsive and state variants, arbitrary values, and a validated JSON theme subset for colors and screen breakpoints. It does not execute Node configuration files or plugins. The first build-mode compile loads a roughly 1.7 MB WASM scanner asset (about 548 KB gzip) and a separate lazy JavaScript chunk (about 90 KB gzip); browser memory and timing vary by device.

Where supported, Connect local folder uses the browser File System Access API. The selected folder handle lasts for the current tab session; explicit save/reload actions detect external edits and ask before overwriting conflicts. ZIP import/export remains available in browsers without that API.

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
