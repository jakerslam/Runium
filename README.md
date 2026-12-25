# Runium

Runium is a standalone, browser-based development workspace extracted from Lycium Code Studio. Simple Dev is a low-friction HTML/CSS/JavaScript playground, Advanced Dev is a multi-file IDE workbench, and Vibe Code is a project-aware prompt and change-review workspace. All three views share the same browser-local project files and isolated preview, with project files and assets, compilation, diagnostics, local Git, tests, and portable exports available as the work grows.

[Runium home](https://runium.vercel.app/) · [Open the workspace](https://runium.vercel.app/workspace) · [Source and releases](https://github.com/jakerslam/Runium) · [Report an issue](https://github.com/jakerslam/Runium/issues/new/choose) · [Parity and support matrix](docs/parity/codepen-2.md) · [Browser-native ceiling](docs/parity/browser-native-ceiling.md) · [Multimodal product vision](docs/roadmap/multimodal-development-vision.md) · [Developer case study](docs/case-study.md)

![Runium Advanced Dev with Explorer, editor, diagnostics, and preview](docs/quality/evidence/campaign-production/advanced-terminal-1440.png)

## Start a project

Choose **Simple Dev** for a compact edit and preview loop, **Advanced Dev** for a multi-file workspace with Explorer, search, history, terminal, Git and editor groups, or **Vibe Code** for project-specific conversation and proposed source changes. Starter projects and templates are available from **Project Options**. The optional **Website starter** includes a favicon, robots policy, web manifest and custom 404 page; create its sitemap only after you know the HTTPS deployment URL. Use the same browser profile to reopen local projects, and export a source ZIP for a portable backup.

The project [case study](docs/case-study.md) describes the architecture and dogfood evidence. The [parity matrix](docs/parity/codepen-2.md) lists supported processors and browser boundaries; [Python runtime support](docs/parity/python-runtime.md) is documented separately.

## Local development

Requires Node.js 24 and pnpm 10 (Corepack supported).

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

Open the Vite URL printed in the terminal. Run `corepack pnpm build` for a typechecked production build, `corepack pnpm preview` to serve it, `corepack pnpm test` for unit tests, and `corepack pnpm test:browser` for Playwright acceptance.

The preparation script generates TypeScript library and worker assets under `public/code-studio`; these are generated locally, not committed. Serve the built directory with a static host that falls back to index.html for application routes. Configure Vite's base for subdirectory hosting and verify worker and asset URLs on that host.

## Boundaries

Projects are stored in the current browser's IndexedDB. Export a ZIP for backup and transfer; browser data may be evicted. Browser preview and package resolution do not provide a general Node.js process, npm installation or server hosting. Git operations use local storage and the existing optional `/api/git` gateway for authenticated remotes; its serverless request/response ceiling is 4 MiB and it does not provide large-repository transport. Publishing uses the user's GitHub Pages repository and credentials. Runium does not host sites itself.

The Website starter's `robots.txt`, favicon, manifest, `404.html` and URL-based sitemap are project files, not managed hosting. Keep indexing policy appropriate to the destination; never publish secrets or assume `robots.txt` provides access control. Sitemap URLs use only a URL the user supplies. Static files under `public/` are included in build export and the supported Pages publication workflow.

Tailwind has two project modes. Runtime Play CDN mode is convenient for experiments and uses Tailwind's development-only browser script. Build-time mode lazily loads Tailwind CSS v4 with the `tailwindcss-iso` browser/WASM scanner, generates CSS from project files, and exports that CSS without the Play CDN. It supports Tailwind's detected utilities, responsive and state variants, arbitrary values, and a validated JSON theme subset for colors and screen breakpoints. It includes a v3 inline source map for authored CSS; detected utility tokens are not mapped to exact HTML/TSX source positions. It does not execute Node configuration files or plugins. The first build-mode compile loads a roughly 1.7 MB WASM scanner asset (about 548 KB gzip) and a separate lazy JavaScript chunk (about 90 KB gzip); browser memory and timing vary by device.

Where supported, Connect local folder uses the browser File System Access API. The selected folder handle lasts for the current tab session; explicit save/reload actions detect external edits and ask before overwriting conflicts. ZIP import/export remains available in browsers without that API.

The preview is sandboxed but is not an OS process boundary. Synchronous runaway preview code cannot reliably be interrupted. Tests and the limited JavaScript step debugger use disposable workers. Do not run untrusted code expecting server-grade isolation.

The former Lycium lecture handoff remains an optional local artifact contract for compatibility; standalone Runium does not publish to a deployed Lycium instance. The legacy `window.lyciumCodeStudio` agent API and storage keys are retained for compatibility. New projects remain portable via source/build ZIP export.

## Product evidence

- [Final closure checklist](docs/quality/final-closure-checklist.md) separates resolved work, competitive gaps, external gates and deferrals.
- [Real-world friction register](docs/quality/real-world-friction-register.md) records reproduced UI and environment friction, impact, fixes and verification.
- [Dogfood report](docs/quality/campaign-dogfood.md), [performance sample](docs/quality/campaign-performance.md), and [release evidence](docs/quality/campaign-release-evidence.md) document the measured scope and its limits.
- [Browser-native ceiling](docs/parity/browser-native-ceiling.md) explains the practical product boundary, official CodePen comparison, browser API tournament, and release stopping criteria.

## Provenance

Extracted from protheuslabs/Lycium main at bcaeff01. Existing source attribution and vendored JS-Interpreter license and notices are in `src/runtime/vendor`. Lycium remains independently maintained; this repository does not depend on its packages.

## Commit messages

Contributor commits and squash-merge pull request titles must use Conventional Commits:

```text
<type>(<optional-scope>): <description>
<type>(<optional-scope>)!: <description>
```

Supported types are `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `style`, `ci`, `build`, `chore`, and `revert`. Mark a breaking change with `!` before the colon or a `BREAKING CHANGE:` footer. The Conventional commits check reports the rejected message, the expected format, and an example. Legitimate merge commits and automated `chore(release): <version>` commits are excluded. Existing history is not rewritten.

## Version tracking

Every branch push creates an immutable `v<package-version>-build.<workflow-run-number>`
tag pointing to the pushed commit. The workflow also uploads a version manifest
with the full SHA. Reruns reuse the same tag; tags never trigger the workflow.
The app shows its version in the header. Local builds use `<package-version>-dev`
and the current Git SHA. Stable releases use the package version itself.
CI must have permission to create tags. Tags do not imply a production deployment.

### GitHub Releases

The push workflow runs tests and builds before publishing a prerelease for each
branch push. Releases include generated notes, a `runium-web.zip` production
bundle, the version manifest, and GitHub's automatic source archives. Tags
identify the exact pushed commit. Reruns replace the release assets for the same
version. Publishing requires Actions write permission for repository contents.

Stable versions are computed only on `main`, after unit tests pass in the Version
and release workflow, from Conventional Commits merged since the previous stable
`vMAJOR.MINOR.PATCH` tag. Merge commits contribute the conventional subject lines
from their bodies. Browser acceptance tests and production archives still run in
the same workflow but no longer block the stable semver bump.
Breaking changes bump major, features bump minor, and fixes, performance
improvements, and reverts bump patch. Documentation, tests, refactors, and other
maintenance commits do not publish a stable release unless a commit includes
`Release-As: patch`, `Release-As: minor`, or `Release-As: major`, or the Version
and release workflow is dispatched with an explicit release level.

The first successful `main` run records the current package version as a baseline
tag and does not republish earlier history. Later stable releases update
`package.json`, prepend `CHANGELOG.md`, create the matching Git tag and GitHub
Release, and attach the rebuilt archive. Release jobs are serialized, skip a
commit when `main` has already moved, and ignore the automated release commit so
the version bump cannot publish itself again. Failed or unmerged pull requests
do not change the package version. The local MCP companion keeps its own version.
