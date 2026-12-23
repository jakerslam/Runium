# Studio shell review

The Studio now uses one shared header for Home, project selection, development views, and execution. The project selector and its adjacent actions share a control. The overflow menu contains feedback, help, build information, and Library navigation. Publishing and snapshot sharing remain separate actions.

## Design comparison

The rendered candidates are in [evidence](evidence). They use the real Studio with temporary presentation styles. Full labels won on wide screens because they identify all three views immediately. The active label is used from 701 to 1150 pixels, with a reserved width to keep the selector stationary. Icon-only switching saved the most space and made the unfamiliar Vibe symbol harder to recognize. Phones retain labels on a second row and respect the Advanced Dev preference.

The references informed specific choices. [VS Code](https://code.visualstudio.com/docs/editing/getting-started/userinterface) keeps editing central and supports quick opening. [Cursor](https://cursor.com/product) exposes search for actions and files. [Figma](https://help.figma.com/hc/en-us/articles/360041064174-Access-design-tools-from-the-toolbar) keeps context tools near the work. [Replit](https://docs.replit.com/features/editor/editor-and-tools) gives Run a prominent position and groups tool access. [CodePen](https://blog.codepen.io/documentation/pen-editor/) separates editing, preview, and sharing. [JetBrains](https://www.jetbrains.com/help/idea/new-ui.html) groups essential actions in a smaller toolbar. [Linear](https://linear.app/docs/search) pairs visible navigation with keyboard access.

Runium keeps Run available for preview refresh and exposes Stop while the preview is running. Its execution model differs from a single persistent process, so a toggle would remove the refresh action during normal use.

## Measurements

The [measurement file](evidence/measurements.json) records a fresh browser session at 1440 by 900. Simple Dev went from 138 to 86 pixels of header and toolbar space. Advanced Dev went from 140 to 86 pixels. This returns approximately 74,880 and 77,760 square CSS pixels respectively to the workspace. The global header in Vibe Code went from 95 to 46 pixels. The conversation and surface headers remain inside their respective panes.

The visible text buttons in the shared header fell from 11 to 5 in Simple and Vibe, and from 12 to 5 in Advanced. The number of visible buttons increased because utility actions now have distinct icons and an overflow control. Project selection and manual save each still take one control activation. At narrow widths, Publish, Share, and Workflows take one additional activation through More actions. Run and Stop remain immediately available.

## Friction register

| View and task | Severity | Before | Change and replay |
| --- | --- | --- | --- |
| All, return Home | High | Home and Projects competed with the editor | Runium opens Home. Library is available from the project menu and overflow. Navigation regression tests cover Library. |
| All, switch projects | High | Selector and action button looked unrelated | The selector and actions share a compact group. The selector remains directly keyboard accessible. |
| All, save | High | Saved text and Save were separate permanent controls | Save exposes status through its tooltip and a live announcement. Failures remain visible. |
| Advanced, inspect layout | Medium | View label, bordered commands, and restoration text occupied the toolbar | Layout controls and commands use compact styling. Automatic restoration is quiet. Explicit actions and errors still report status. |
| Simple, adjust layout | Medium | Layout, Settings, and Git repeated labels around familiar controls | Layout retains its value. Settings and Git have names and tooltips. Files stays labeled. |
| All, publish on a phone | Medium | Actions wrapped onto additional rows | Publish and Share move into More actions. The extra tap preserves separate intent. |
| All, inspect build | Low | Commit and version consumed permanent space | About Runium shows both from More actions. Feedback diagnostics still include build information. |

The baseline and final screenshots are stored together in [evidence](evidence). The comparison includes the three view selector candidates, the project switcher, overflow, and narrow screens.

## Refinement and replay

1. Consolidated the header and removed the global tagline and build label. Kept project selection directly available.
2. Reduced button borders, retained meaningful labels, and added responsive overflow. Browser accessibility checks caught a mismatch between a visible project name and its accessible name. Keeping the existing project selector fixed it.
3. Replayed the workspace and navigation tests, restored the save status announcement used by existing workflows, and updated the mobile navigation tests to exercise overflow. Layout restoration messages now disappear automatically or remain visible when recovery is needed.

Run the evidence script with the development server on port 5211. Set `PLAYWRIGHT_BASE_URL` for another server. Set `RUNIUM_BASELINE_URL` to a server running the baseline commit to regenerate the comparison. The script uses visible controls and writes screenshots and measurements.

## Remaining limits

The unit suite passed 366 tests. The browser suite passed 136 tests with 7 skipped, and the focused Studio suite passed all 3 tests. Typechecking and the production build passed. The browser workflows cover project editing, preview, navigation, saving, export, and the returning developer experience.

An isolated Codex session paired through the rendered AI Connections UI, proposed and applied file changes, ran and inspected the preview, and disconnected. The [session screenshot](evidence/codex-session.png) shows the resulting preview. In-app provider responses were exercised with a mock because live provider credentials were unavailable. Browser zoom and operating system text scaling can differ from viewport resizing, so the automated width checks do not cover every accessibility setting.
