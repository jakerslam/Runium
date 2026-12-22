# Runium Launch Readiness, Distribution & Maintenance Plan

## 1. Deployment Status

- **Current production state:** PRs #26–#31 are merged; Vercel and GitHub Pages deployed main merge `080cec3a4bce0e7238eaae9ef1c683833cf913d9`. Main release and Pages workflows passed. Production replay passed for rename, Stop Preview, ZIP conflict choices, Python runtime/curriculum, and Runium self-import/edit. See [production verification](quality/production-verification.md) for the CI and smoke evidence.
- **Deployment path:** The repository’s Vercel project is connected to GitHub. The production build includes `dist/`, static compiler assets (`public/code-studio/`), Web Workers, WASM assets, and `api/git.ts`.
- **CI/Release:** GitHub Actions (`Version and release`) builds `runium-web.zip` and `src/version.generated.json` on every push to `main`.

## 2. Organic Distribution Plan

- **Target Communities:** Frontend/web-dev forums, open-source/local-first software directories, and educational/coding-workshop communities.
- **Positioning:** Local-first browser playground with no mandatory accounts, no arbitrary project limits, Simple + Advanced views, and native GitHub sync within documented 4 MiB gateway limits.
- **Standards:** Disclose project affiliation; do not overclaim Node.js/cloud parity.

## 3. Post-Launch Success Metrics (Privacy-Respecting)

- **Primary Goal:** At least 5 genuine returning users in the first month after authorized public launch.
- **Metrics:** Returning users, project creations, successful compilations, repeat project usage, GitHub import usage, and user-reported defects (never collecting source code or private repository contents).

## 4. Maintenance Mode & Nonblocking Backlog

- **Maintenance:** Security updates, dependency updates, regression fixes, and Lycium embed compatibility.
- **Nonblocking Backlog:**
  - Virtual `node_modules` `.d.ts` type-snapshot fetcher.
  - Broader ESLint / Stylelint rule coverage beyond the documented browser-safe diagnostics subset.
  - Preact / Solid / Lit representative acceptance projects.
  - Metadata-only IndexedDB index queries and bulk library actions.
- **Future Optionality:** See [Advanced Dev scope](roadmap/vscode-lite.md) and the [multimodal product roadmap](roadmap/multimodal-development-vision.md).
