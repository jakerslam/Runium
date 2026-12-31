# Mobile workspace polish

## Scope

The pass starts from main at `fb1973d`. The workspace keeps its existing mode identities and desktop layouts. The phone header moves settings, publishing, sharing, feedback and agent access into an overflow menu. Project navigation and Run remain visible.

Simple Dev starts on the editor on phones. Preview and split are available from the surface switcher. A shrinking visual viewport minimizes the split preview while editing, with a Pin preview override. File creation opens the new file and closes the browser on phones. Console opens as a temporary panel. Desktop layout preferences remain separate from the mobile surface selection.

Vibe Code retains its conversation and purple identity. Terminal and execution progress remain available through More. The existing project thumbnail system continues to render previews when possible and falls back to technology artwork. The library uses two columns at suitable phone widths and retains list view.

The coding shortcut strip remains the existing candidate. It appears while the editor is focused. The keyboard design tournament remains a separate initiative.

## Visual evidence

All images use Chromium at 390 × 844 with matching light or dark preferences. The sign-in screenshots use a local deployment with a placeholder public authentication configuration so both provider buttons are visible. No sign-in is performed against that configuration.

| Surface | Before | After |
| --- | --- | --- |
| Sign-in, light | [Before](evidence/mobile-polish/before/auth-light.png) | [After](evidence/mobile-polish/after/auth-light.png) |
| Sign-in, dark | [Before](evidence/mobile-polish/before/auth-dark.png) | [After](evidence/mobile-polish/after/auth-dark.png) |
| Home, light | [Before](evidence/mobile-polish/before/home-light.png) | [After](evidence/mobile-polish/after/home-light.png) |
| Home, dark | [Before](evidence/mobile-polish/before/home-dark.png) | [After](evidence/mobile-polish/after/home-dark.png) |
| Library, light | [Before](evidence/mobile-polish/before/library-light.png) | [After](evidence/mobile-polish/after/library-light.png) |
| Library, dark | [Before](evidence/mobile-polish/before/library-dark.png) | [After](evidence/mobile-polish/after/library-dark.png) |
| Simple Dev, light | [Before](evidence/mobile-polish/before/simple-light.png) | [After](evidence/mobile-polish/after/simple-light.png) |
| Simple Dev, dark | [Before](evidence/mobile-polish/before/simple-dark.png) | [After](evidence/mobile-polish/after/simple-dark.png) |
| Vibe Code, light | [Before](evidence/mobile-polish/before/vibe-light.png) | [After](evidence/mobile-polish/after/vibe-light.png) |
| Vibe Code, dark | [Before](evidence/mobile-polish/before/vibe-dark.png) | [After](evidence/mobile-polish/after/vibe-dark.png) |

Split examples are available in [light](evidence/mobile-polish/after/split-light.png) and [dark](evidence/mobile-polish/after/split-dark.png). Library examples use newly created projects with fallback artwork.

## Verification

The dedicated mobile Playwright configuration runs WebKit with iPhone 13 settings and Chromium with Pixel 7 settings. It exercises project creation, HTML, CSS and JavaScript edits, interactive preview, file creation, switching views, reload, ZIP export and source inspection. It also covers narrow and landscape navigation, simulated keyboard viewport changes, and a mocked Vibe provider with review and application of a proposal. The normal workspace and authentication browser tests cover desktop and theme behavior.

Production at [runium.vercel.app](https://runium.vercel.app) returned HTTP 302 from the Google and GitHub authorization endpoints to accounts.google.com and github.com respectively. The check stopped before provider login. Real account sign-in, session restoration and logout on production require a provider account and remain unverified.

## Device limits

Playwright uses browser engines and device settings. It does not provide physical iOS Safari or Android Chrome hardware, native keyboards, touch selection handles or actual operating system accessibility services. The keyboard test simulates visual viewport changes. Physical device testing of those behaviors, safe areas and OAuth return remains outstanding.
