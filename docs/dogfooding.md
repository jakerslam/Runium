# Internal Dogfooding Findings (Runium-in-Runium)

Evaluation of importing `jakerslam/Runium` into Runium:

1. **Editing Runium's source:** Works — TypeScript/TSX files open in CodeMirror 6 with syntax highlighting, multi-selection, and project-wide search.
2. **TypeScript diagnostics:** Partial — `codeStudioTypeScriptService` provides in-browser TS diagnostics, though `node_modules` types not snapshotted in `browserTypeFiles` are unavailable.
3. **Managing Runium's Git repository:** Works for shallow/branch workflows within the `4 MiB` `/api/git` transfer cap. Full-history clones of large repositories may exceed the `4 MiB` serverless payload cap.
4. **Compiling Runium (`vite build`):** Not supported in-browser — Runium's own build relies on `scripts/prepare.mjs` (Node `fs`, `esbuild` bundling worker, copying WASM) and Vite plugins.
5. **Running Runium's tests (`vitest`, `playwright`):** Not supported in-browser — requires Node.js and Chromium process execution.

**Key takeaway for next milestone:** Adding a lightweight browser-native virtual `node_modules` type-snapshot fetcher and a remote/WebContainer runner option will unlock full self-hosting.
