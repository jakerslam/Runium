# Formatter and diagnostics acceptance assessment

## Scope

This assessment records the formatter and Problems workflows that are visible in Code Studio. It combines direct inspection of the implemented formatter APIs with Playwright coverage in `e2e/formatter-diagnostics-acceptance.spec.ts` and the existing formatter compatibility test in `e2e/formatting-browser-compatibility.spec.ts`.

## Implemented behavior

- **Format Document:** The Project Settings panel exposes a rendered button. The editor formats the active supported file and reports success or a formatter error in the settings status.
- **Format Selection:** The command palette offers a selection action. The active editor requires a nonempty selection. Range formatting is supported for Prettier file types; SQL and Ruff selection requests return an unsupported-range error.
- **Format Project:** Formatting first creates a change review. The user can inspect per-file before/after text, apply one file or all files, and reject changes. Application checks that the source has not changed since the review opened.
- **Format on save:** The preference is saved in browser settings and formatting is applied before project persistence through the explicit save shortcut and the autosave path.
- **Format on paste:** The preference is saved in browser settings. For supported text extensions, the paste handler formats the pasted range and keeps the original paste if formatting fails.
- **Configuration discovery:** Prettier reads a root `.prettierrc`, `.prettierrc.json`, or `prettier.config.json`; `package.json` `prettier` values are merged afterward. Ruff reads root `ruff.toml` or `.ruff.toml`. SQL Formatter reads root `.sql-formatter.json`. Stylelint reads `.stylelintrc`, `.stylelintrc.json`, or `stylelint.config.json`.
- **Unsupported files and invalid syntax:** Unsupported extensions return an explanatory formatting error. Malformed JSON in a formatter config and syntax errors in a supported source file also surface errors without replacing the source with partial output.
- **Diagnostics:** CodeMirror syntax parser diagnostics, project/module and TypeScript diagnostics, and preview runtime errors are listed in Problems. Selecting a source diagnostic opens its file and selects the reported line. Syntax diagnostics are recomputed after edits. Preview runtime build errors are log entries and can remain until the preview is rerun or the debug log is cleared.
- **Undo after project formatting:** There is no dedicated project-format undo command. The reversible workflow provided by the app is to save a project snapshot before formatting and restore that revision afterward; restore saves a recovery snapshot before replacing the current project. CodeMirror undo is a separate editor history and is not treated as project-level undo.

## Verification map

| Workflow | Rendered UI coverage | API/browser module coverage |
| --- | --- | --- |
| Format document | Diagnostic in new acceptance spec (expected failure described below) | Existing compatibility spec |
| Format selection | New acceptance spec contains the rendered command-palette action; blocked by the earlier Format Document diagnostic in the same test | Not separately asserted in the compatibility spec |
| Project review/apply/undo | New acceptance spec (review, apply, snapshot restore) | N/A |
| Format on save/paste | New acceptance spec | N/A |
| Prettier config discovery | New acceptance spec (`.prettierrc.json`); not reached until the request routing issue is fixed | Existing compatibility spec |
| Unsupported type/invalid syntax | New acceptance spec; not reached until the request routing issue is fixed | Existing module tests cover formatter calls, not UI status |
| Diagnostics navigation/clear | New acceptance spec clears the syntax diagnostic for the repaired source; an unrelated stale runtime build error remains until preview rerun/clear. Existing `diagnostics-lifecycle.spec.ts` covers HTML warning navigation and repair | N/A |
| Dev and production formatter module paths | Existing compatibility spec selects source module in dev and built asset with `RUNIUM_PREVIEW=1` | Same |

## Limits

The added UI spec does not claim UI coverage for every Prettier config spelling, Python/Ruff, SQL, style, Markdown, unsupported selection ranges, malformed config JSON, TypeScript diagnostics, or runtime-error navigation. Existing module-level compatibility coverage exercises JavaScript, Python, SQL, ESLint, Ruff, Stylelint, and CSS fixes in both the Vite source-module and built-asset paths when the spec is run in dev and preview modes.

## Observed UI diagnostic

The rendered Format Document request currently does not finish in the dev browser. The test opens `/`, clicks Advanced Dev, selects `script.js` in the Project files tree, fills `Code editor script.js` with `const greeting='hello'\n`, then presses `ControlOrMeta+Shift+f`. The status bar stays at `Local project · Formatting…` and the editor is unchanged after the 5 second assertion timeout. The existing module compatibility test passed in the same dev server in 4.4 seconds, so this is not a slow Prettier module load. The test is marked as an expected-failure diagnostic so it cannot be mistaken for a green acceptance result. Project Options → Format current file uses the same `requestFormat()` path.

In the focused dev run, the Format on save/paste, project review/apply/snapshot restore, and syntax diagnostic navigation/clear tests passed. The expected-failure Format Document diagnostic and existing module compatibility test also completed; Playwright reported four test cases passed because the known UI failure is explicitly marked expected. The config, unsupported-extension, invalid-syntax, and selection assertions in that same test are present but not reached until request routing is repaired.

The formatter UI spec still needs a production preview run to validate rendered workflows against both builds. `RUNIUM_PREVIEW=1` assumes a matching `dist/` build exists. The source branch is intentionally unchanged.
