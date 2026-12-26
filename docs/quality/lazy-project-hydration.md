# Lazy project hydration

## Current behavior

The project library reads canonical project metadata separately from file bodies. Opening, duplicating, exporting and generating a visible card preview load the selected project through `loadLibraryProject`. Studio shows a read-only Explorer from metadata while `loadSandboxProjects` loads the bodies. Editing and saving begin only after that load completes. This is a metadata preview, and Studio still loads all project bodies.

## Boundary for inactive projects

Do not put empty file bodies into the editable project array. Studio project selection reads that array synchronously. The project controls use it for deletion and fallback selection, workspace backup serializes it, and the local persistence hook uses it as the complete list of projects. The cross-tab handler interprets absent IDs as deletions. A placeholder could therefore produce an incomplete backup, erase source on save or remove projects in another tab.

## Implementation plan

1. Keep a separate catalog containing IDs, names, file paths and revisions. Keep only fully hydrated projects in the editable map. Treat a missing map entry as unloaded, never deleted.
2. On selection, load the requested project and verify its revision before exposing it to editors. Ignore stale responses when the user selects another project. Keep the current project usable if loading fails.
3. Change persistence to accept explicit per-project writes and deletions, with revision checks inside the IndexedDB transaction. Preserve records outside the loaded map. Broadcast explicit changes and deletions with revisions instead of interpreting omissions as deletions. Handle older tabs during rollout.
4. Load full source before duplicate, export, snapshot or trash operations. Workspace backup must combine persisted projects with unsaved hydrated edits and report any read failure before producing an archive.
5. Test switching during a load, save with an unloaded project, delete and restore, concurrent edits in another tab, failed reads, complete backup contents and preservation of binary assets. Verify source bytes and revisions after reopening the database.
