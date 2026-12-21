# Runium User Guide

Runium is a local-first, browser-native frontend development environment. No account is required to create, edit, compile, preview, or export projects.

## Getting Started

1. Open Runium and start editing immediately in **Simple Dev**, a lightweight frontend playground with HTML, CSS, JavaScript, and a live preview arranged together.
2. Switch to **Advanced Dev** for a multi-pane IDE workbench with a shared activity sidebar, project-wide search, editor groups, diagnostics, terminal, and Git source control.
3. Use **Vibe Code** to describe a change in project context, compare the shared preview and source, then review proposed file changes before applying them.

These are different workflows over the same active project and filesystem. Changes made in any view are available when you switch to another; each view keeps its own workspace layout preferences.

## Supported Languages & Processors

Runium automatically detects processors from file extensions (`.md`, `.pug`, `.scss`, `.sass`, `.less`, `.styl`, `.ts`, `.tsx`, `.jsx`, `.coffee`, `.vue`, `.svelte`) and also supports Classic global preprocessor settings:

- **HTML:** Plain HTML, Markdown (`marked`), Pug (isolated worker + sandboxed iframe).
- **CSS:** Plain CSS, SCSS/Sass (Dart Sass with local `_partial.scss` resolution), Less (`javascriptEnabled: false`), Stylus (worker), PostCSS (`postcss-nested`, `postcss-simple-vars`, `postcss-calc`, `postcss-custom-media`), LightningCSS vendor prefixing, Normalize/Reset.
- **JavaScript & Frameworks:** ES modules, Classic scripts, TypeScript, JSX/TSX, CoffeeScript, `@babel/standalone` vetted plugins (isolated worker), Vue 3 SFC, Svelte 5.

## Package Management

- Search npm packages directly in Simple Dev Settings or declare dependencies in `package.json`.
- Undeclared bare imports (e.g., `import confetti from "canvas-confetti"`) are detected automatically with one-click `+ Add` buttons.
- Packages resolve via `esm.sh` import maps in the browser; Node.js built-ins and npm lifecycle scripts are not supported.

## GitHub Integration

- Clone, stage, commit, branch, fetch, pull, and push using `isomorphic-git` and the `/api/git` smart HTTP gateway.
- Authenticate with a scoped GitHub Personal Access Token (stored in memory/session only, never in project files or exports).
- **Transfer limit:** `/api/git` enforces a `4 MiB` request/response limit to stay within Vercel serverless payload limits.

## Persistence, Export & Sharing

- Projects are stored locally in IndexedDB with no arbitrary project-count limits.
- The Project Library shows the browser's storage estimate and whether persistent storage is enabled. You can request persistence and download or restore a workspace backup from that screen. Browser estimates are approximate; keep a downloaded backup for portable recovery.
- Export portable **HTML** or **ZIP** archives (`src/` + `dist/` + `playground.json`), or generate compressed `z1.` share links (up to 16,000 characters).
- Embeddable examples (`/embed/code-studio`) support editable, read-only, results-only, and exercise-check modes.

## Keyboard Shortcuts

- `Ctrl/Cmd + S`: Save project
- `Ctrl/Cmd + Enter`: Run preview
- `Ctrl/Cmd + Shift + F`: Format code
- `Ctrl/Cmd + F`: Search
- `Tab`: Expand Emmet abbreviations in HTML/CSS

## Known Limitations

- No general-purpose Node.js execution, Vite plugin execution, or npm lifecycle scripts.
- No cloud project sync, real-time multiplayer editing, or hosted asset CDN.
- Runaway synchronous JavaScript in the preview iframe can still block the browser tab's preview process.
