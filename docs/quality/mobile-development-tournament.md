# Mobile development input tournament

## Scope and evidence

The development-only fixture lives at `/tools/mobile-tournament/index.html` on the Vite development server. It is not a production entry point. Run `RUN_MOBILE_TOURNAMENT=1 pnpm exec playwright test e2e/mobile-input-tournament.spec.ts` to replay the browser checks. Screenshots and action counts are in [mobile-input](evidence/mobile-input/). The fixture exercises HTML forms, CSS declarations, JavaScript functions with loops and conditions, and returning to typing. The production Simple Dev regression is `e2e/mobile-simple-input.spec.ts`.

The browser checks use a 390 × 844 Chromium viewport. Recorded actions include selecting a language, clearing the editor, inserting and editing structures, navigating placeholders, and editing an existing line using text selection. The toolbar-only candidate uses ordinary typing for complete structures. They are automation actions, not human taps. Elapsed times include browser automation and assertions. These measurements establish functional coverage, not human typing speed. Physical keyboards, iOS Safari, Android Chrome, and one-handed comfort still need device testing.

## Review

Scores are design-review estimates on a 1–10 scale, informed by the working fixture and screen use. They are not participant ratings. Columns follow the requested weights.

| Candidate | Efficiency 25% | Space 20% | Interaction 20% | Discovery 15% | One hand 10% | Maintenance 10% | Weighted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [A · Syntax toolbar](evidence/mobile-input/A.png) | 8 | 9 | 7 | 8 | 8 | 9 | 8.10 |
| [B · Code palette](evidence/mobile-input/B.png) | 7 | 7 | 8 | 7 | 7 | 9 | 7.40 |
| [C · Coding keyboard](evidence/mobile-input/C.png) | 6 | 3 | 5 | 6 | 6 | 5 | 5.10 |
| [D · Contextual composer](evidence/mobile-input/D.png) | 7 | 8 | 7 | 5 | 7 | 6 | 6.80 |
| [E · Hybrid](evidence/mobile-input/E.png) | 8 | 8 | 8 | 8 | 8 | 8 | 8.00 |

Recommend E with A's compact strip and B's optional structure palette. Language-specific suggestions use shared structure definitions. A alone requires typing longer constructs. B adds a navigation step. C occupies substantial height and replaces the native keyboard in the fixture. D reduces choice but makes the ordering less predictable. E preserves native typing and keeps infrequent structures collapsed. The production implementation uses CodeMirror snippets for editable fields and retains undo history.

## Reliability and limitations

The mobile viewport adapts to a reduced visual viewport while editing. The browser's native keyboard remains enabled in production. Existing project storage remains authoritative. The focused browser regression checks insertion, undo, redo, preview and reload recovery. Device-specific keyboard behavior and authenticated OAuth completion require real-device and account verification.

The production authentication configuration was missing its production target. The existing public Supabase URL, publishable key and enabled flag were added to Production. The public Supabase settings endpoint returned HTTP 200 with Google and GitHub enabled. OAuth redirect allowlisting and a complete provider sign-in still require an authenticated browser session.
