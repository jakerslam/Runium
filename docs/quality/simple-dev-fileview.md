# Simple Dev FileView

## Architecture

Simple Dev already had stable panel and file IDs and shared CodeMirror documents. Its file picker was a full-project list, while its separate flat file menu could not show the shared hierarchy. The workbench Explorer and project filesystem already support folder navigation, file operations and safeguards.

Simple Dev now renders that Explorer on demand on the left. Selecting an existing file focuses its panel; the context menu also offers a second view or replacement of the active panel. The header picker shows a shared list of up to 12 recent files and can browse the complete Explorer. Panel sizes, arrangement, FileView visibility and width, and recents are saved per project alongside the existing panel layout. Preview configuration remains independent of panel assignments.

The existing editor and project update path remain authoritative across views. Binary assets stay available in Explorer; opening them uses the existing asset preview. Large layouts scroll rather than shrinking editors indefinitely. Drag docking is not added; contextual actions provide panel assignment.

## Browser evidence

[Before](evidence/simple-dev-before.png) and [after](evidence/simple-dev-after.png) show the same dashboard fixture at 1440 × 900. The after image opens FileView and adds a second JavaScript module.

The browser regression covers opening and restoring panels, eight TypeScript files, editing and reopening a file across views, and keeping the preview entry unchanged when opening another HTML file. The existing persistent-preview regression was updated to use the recent-file menu.

## Repository replay

The local browser replay in `scripts/dogfood-simple-dev-fileview.mjs` reads tracked text files from local checkouts, seeds an isolated browser project, opens three same-language files through Explorer, and checks panel count after reload. No repository contents are uploaded or committed by the replay. Large repositories are limited to 120 files and 1.2 million characters to fit browser storage.

| Repository | Commit | Text files tracked | Files seeded | Panels before/after reload |
| --- | --- | ---: | ---: | ---: |
| PsychMap | d862c60 | 58 | 58 | 5 / 5 |
| Quark-LM | 3d3a5e1 | 8 | 8 | 3 / 3 |
| Namespace Analyzer | 2f3df00 | 45 | 43 | 4 / 4 |
| HexLand | 8fb1594 | 1121 | 120 | 5 / 5 |
| Runium | 11680af | 678 | 120 | 5 / 5 |

These are navigation and persistence replays, not builds of the external projects. Some files exceed the seed size limits. Run with a local development server and `node scripts/dogfood-simple-dev-fileview.mjs http://127.0.0.1:5367 Name=/path/to/checkout`.

## Limits

Panel layouts use the existing linear arrangement and scrolling. Independent cursor positions for two views of the same file depend on the existing editor cache. Browser storage limits still apply to project contents.
