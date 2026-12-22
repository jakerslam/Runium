# Competitive UX dogfood

## Scope and evidence

Study date: 2026-12-22. Synthetic fixture: UX Lab (HTML, CSS, JavaScript, README, assets and nested source). No competitive project was published, no paid AI was invoked, and existing projects were not edited. Desktop control ended after the VS Code interaction. Temporary desktop permissions can be revoked.

| Product | Direct interaction | Limits |
| --- | --- | --- |
| CodePen | Entered HTML, CSS and JavaScript in a new Pen; observed automatic preview rendering; opened Settings and Template. | Unsaved session; preview rebuilt during the attempted button interaction, so the counter increment was not verified. No save or sharing. |
| VS Code | Opened the disposable local folder, opened two files, used Explorer Rename, changed the stem, confirmed it, and split the editor. | Terminal menu was opened; desktop control changed before command execution. Other terminal and editor capabilities below are documentation based. |
| Replit | Opened home and Create something new; inspected Empty project and other choices. | Home displayed a plan prompt. Empty project did not open a workspace in this session. No plan or agent credits used; workspace workflows are documentation based. |
| Runium | Local browser acceptance exercises Explorer rename, extension confirmation and reference repair. | See release workflow for full suite results. Production verification requires the merged deployment. |

See [workflow comparison](workflow-comparison.md), [findings](findings-register.md), and the product notes. Documentation links are provided in each note. No account screenshots are retained.

The [rename tournament](rename-tournament.md) includes rendered prototypes and sanitized local before/after screenshots. The CodePen session used the visible three-editor Pen interface; the newer file-based 2.0 workspace was not verified directly.
