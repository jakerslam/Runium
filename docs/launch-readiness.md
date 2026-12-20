# Runium Launch Readiness, Distribution & Maintenance Plan

## 1. Deployment Status

- **Blocker:** Vercel CLI/account authorization is not configured in the current environment (`vercel not found`).
- **Required Action:** Run `vercel login` (or connect `jakerslam/Runium` in the Vercel dashboard) to deploy `dist/`, static compiler assets (`public/code-studio/`), Web Workers, WASM assets, and `api/git.ts`.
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
  - ESLint / Stylelint Web Worker diagnostics.
  - Preact / Solid / Lit representative acceptance projects.
  - Metadata-only IndexedDB index queries and bulk library actions.
- **Future Optionality:** See [vscode-lite.md](file:///Users/jay/Document%20%28Lcl%29/Coding/Runium/docs/roadmap/vscode-lite.md).
