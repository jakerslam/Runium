# Pre-launch closure: populated library

Baseline `cdeb1d0886b8c0b8556887475387f30d39afb9a1` (0.28.1). The GitHub commit status reported Vercel success. A fresh Chromium session opened https://runium.vercel.app/ and continued locally without a page error. This smoke check does not establish authenticated, remote Git or cloud behavior.

## Finding V-01

| Field | Evidence |
| --- | --- |
| Campaign / surface | A / project library cards |
| Severity / owner | P2 / workspace UI |
| Objective | Open a project action without confusing it with thumbnail controls |
| Reproduce | Create several projects, open Library in grid view, inspect the menu beside each thumbnail. |
| Expected | Actions sit with the project metadata and retain keyboard focus. |
| Actual | The menu straddled the artwork and metadata boundary, competing with the favorite control. |
| Cause / fix | The card menu was positioned relative to the card bottom using a fixed 53 px offset. Position it within the metadata area and reserve space for the control. |
| Verification | [Desktop before](evidence/prelaunch-audit/library-populated-before.png), [desktop after](evidence/prelaunch-audit/library-populated-after.png), [mobile before](evidence/prelaunch-audit/library-mobile-before.png), [mobile after](evidence/prelaunch-audit/library-mobile-after.png). Four disposable projects were created through the UI in isolated Chromium contexts. Browser regression: `e2e/library-card-actions.spec.ts`. |
| Status | Locally implemented. Deployment and independent visual review pending. |

The change follows the compact contextual controls seen in the [Replit editor reference](https://docs.replit.com/features/editor/editor-and-tools). Screenshots show actual rendered project previews. This is a narrow improvement and does not establish a 9/10 library score.

## Independent review

A separate review of the first change found the desktop placement clear and list layout unaffected. The reviewer flagged the small touch target and untested narrow, dark and list states. The follow-up enlarges the mobile action target to 40 px and adds a 320 px browser case and pointer activation of Rename. Dark theme, list layout, long names and physical touch remain unverified.
