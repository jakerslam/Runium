# CodePen Classic browser-native parity

Scope: Classic, not CodePen 2.0. Status describes working behavior, not merely
presence of controls. Reference: [Editor View](https://blog.codepen.io/documentation/editor-view/),
[panel resizing](https://blog.codepen.io/documentation/full-screen-editing/),
[Pen Editor](https://blog.codepen.io/documentation/pen-editor/),
[library settings](https://blog.codepen.io/documentation/using-javascript-libraries/),
[templates](https://blog.codepen.io/documentation/templates/),
[Classic vs 2.0](https://blog.codepen.io/docs/what-changed/).

| Classic behavior | Runium implementation | Status | Evidence / limitations / next work |
| --- | --- | --- | --- |
| HTML/CSS/JS panels | Simple Dev classic layout | Partial | Chromium workspace tests; verify editor commands individually |
| Resize, collapse, maximize | Panel controls and saved proportions | Partial | Shared editor state keys; browser tests cover preview continuity across layouts |
| HTML preprocessors | Markdown, Pug | Partial | Compiler tests; other historical processors not supported |
| CSS processors | Sass, SCSS, Less, Stylus, PostCSS options | Partial | Compiler tests; browser-specific prefix targets need further verification |
| JavaScript processors | JS, TS, JSX, TSX, CoffeeScript | Partial | Compiler tests; not arbitrary Babel plugins |
| External resources | Ordered HTTPS resources and presets | Partial | Browser CORS and availability apply; no hosted assets |
| Live preview | Auto/manual, debounce, Run/Stop, viewport and fullscreen | Partial | Browser tests cover Run/Stop; cross-origin sandbox limits inspection |
| Console | Structured logs, filtering, evaluation | Partial | Existing debug console; verify full error source mapping |
| Project library | Local search, sort, favorites, collection, metadata, duplicate, trash | Partial | Chromium tests cover library actions and v2 to v3 migration; metadata local to browser, not yet portable |
| Templates | Built-in and user templates | Partial | Existing workspace workflow |
| Import/export | HTML/ZIP and source/build export | Partial | CodePen-style local references, binary assets and portable manifests covered by import tests; arbitrary build systems are not supported |
| Assets | Local data assets and previews | Partial | No hosted CDN; reference diagnostics available for supported imports |
| Sharing and embeds | URL artifacts, editable/read-only/results views | Partial | Bounded deflate links and legacy decoding tested; URL length limited |
| Public URLs, profiles, collaboration | No hosted service | Backend-dependent | Explicitly deferred; links contain local serialized data |
| Hosted assets and deployment | Static exports only | Backend-dependent | No hosted asset or execution service |
| CodePen 2.0 blocks | Outside scope | Not applicable | Separate future campaign |

## Verification

Run `pnpm test`, `pnpm test:browser`, `pnpm typecheck` and `pnpm build`.
Record actual workflow results alongside each update; untested controls are not
proof of parity. Classic's public URLs and account-based collections are not
replicated by local browser storage.

IndexedDB v3 migrates the legacy collection into individual project records in
the upgrade transaction. The legacy record is retained for recovery; saves
write changed records only. Reads still load the collection for the editor.

### Latest checkpoint

Console debug messages are forwarded and filterable. Chromium covers unhandled
rejections, preview continuity across Simple/Advanced and layout changes, and
custom preview dimensions. Shared editor state keys preserve editor history
across workspace modes. ZIP imports preserve supported binary assets and
authored HTML references. Local classic scripts execute at their authored
positions with browser globals and native defer/async attributes; portable
exports preserve these scripts. Chromium verifies ordered shared globals.
Module scripts continue through the module bundler. Arbitrary historical
CodePen preprocessors and exact network timing are not supported.

Editor preferences now include spaces/tabs, width, font, theme and wrapping
in Simple Dev settings. CodeMirror multiple selections are enabled. The
preference persistence workflow passes in Chromium.

Full HTML preview now preserves document attributes (including language,
direction and classes) and external body scripts. The compiler regression
suite covers these cases.
