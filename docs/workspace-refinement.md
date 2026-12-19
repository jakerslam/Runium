# Simple Dev and Advanced Dev

Both views use the same project state, editor implementation, persistence,
compiler, Git services and preview controller. Switching views does not copy or
convert the project. View selection is stored per project; the project menu's
Default view setting supplies the fallback for new projects.

## Simple Dev

Classic, side-by-side, stacked, editor-only and preview-only layouts use the
existing browser editor and preview. Layout and split proportions are saved
locally. Files opens a compact project path manager for creating files and
folders, opening files, copying, moving, renaming and deleting paths. File
operations reuse the project filesystem services, including reference repair
on moves. Undo file change remains available in the status bar.

Settings contains preprocessors, external resources and library presets.
Run and Stop share the main toolbar with Advanced Dev. The console is
collapsible. The mobile editor uses language tabs.

Remaining limitations: the classic panel arrangement is oriented around web
projects; additional files can be opened by path, but arbitrary editor groups
and non-web runtime processes are not available here. Simple layouts are stored
globally in this browser rather than independently per project. File upload
and download use the existing import/export controls rather than the compact
path manager.

## Advanced Dev

The existing Dockview workbench provides dockable panels, editor groups,
activity views, named layouts and layout restoration. Project services provide
search, diagnostics, tests, Git, dependencies and preview inspection. The
workbench has a compact tab-oriented fallback for opening panels on narrow
screens.

Remaining limitations: the desktop workbench is not yet a fully responsive
mobile IDE. Runtime support is browser-only; there is no general Node process,
npm shell or authenticated remote Git. Switching views remounts the preview
frame, so in-frame application state may reset even though project and
execution history remain in the shared controller. Editor selection and
scroll state are not guaranteed across view switches.

## Acceptance

Type checking, production build, unit tests and Chromium browser tests cover
this checkpoint. Browser coverage includes file creation and switching views,
workspace restore and exercise checks. Desktop and narrow viewport screenshots
were inspected locally. More end-to-end coverage is needed for Git conflict
resolution, mobile Advanced layouts and layout restoration.
