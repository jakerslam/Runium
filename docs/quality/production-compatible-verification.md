# Production-compatible verification

The development suite includes tests that import source modules through Vite. Such imports cannot run against a static production host. Keep those tests in the development suite while exercising public UI paths in built-preview and live checks.

The external embed regression starts a separate loopback HTTP site and embeds Runium across origins. It checks split, results-only and editor-only modes, initial file selection, light theme, nested binary assets, independent projects and host reload. The deployed baseline reproduced an editor-only presentation failure. The candidate fixes that behavior and passes locally. The same test can run against the production alias with `PLAYWRIGHT_BASE_URL=https://runium.vercel.app pnpm exec playwright test e2e/external-embed.spec.ts`.

The browser suite also covers detached preview reload, project history, keyboard resizing and popup recovery. Production checks must be tied to the exact deployed commit and repeated after merging. No debugging endpoint or privileged host channel is exposed to preview code.

The mixed-template public workflow test also exercises Nunjucks includes, SCSS and TypeScript through the workspace and verifies the exported build archive. It can run against a static deployment without importing source modules in the browser.
