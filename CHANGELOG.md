# Changelog

Stable versions are generated from Conventional Commits merged to `main`.
The current package version is the baseline until the first computed release.

## 0.33.2 (2027-01-02)

### Fixes

- **runtime:** preserve executable files in native snapshots (#319) (a6d3904)

### Maintenance

- **workspace:** remove dead wiring and consolidate shared helpers (#318) (ee9d8ca)

## 0.33.1 (2027-01-02)

### Fixes

- **runtime:** discover imports in TypeScript generic functions (#317) (af88474)

## 0.33.0 (2027-01-02)

### Features

- **workspace:** fortify native and scoped development (104551c)

## 0.32.0 (2027-01-02)

### Features

- **visual-dev:** show pixel distance guides for selections (#313) (4da123b)
- **agent:** share Vibe conversations with floating assistant (9bfb8aa)

### Fixes

- **vibe:** validate streamed events and record self-host replay (#314) (2c47016)

## 0.31.0 (2027-01-01)

### Features

- **visual-dev:** support layer placement and static component extraction (#305) (428fc49)
- **visual-dev:** expose source operations through MCP (8b84eff)
- **visual-dev:** expose source operations through MCP (58fd154)
- **visual-dev:** expose reviewed structural operations to agents (ee5af2a)
- **visual-dev:** expose reviewed structural operations to agents (4c631cb)

### Fixes

- **ai:** show OmniRoute only when configured and ready (c93a6a6)
- **workspace:** keep persistence handler within file size limit (c6fbd35)
- **mcp:** export selected lazy source and preserve submitted context (#304) (a3fb593)

### Maintenance

- **storage:** verify preview recovery after rerunning (b806714)

## 0.30.1 (2027-01-01)

### Fixes

- **vibe:** harden OmniRoute streaming and proposal review (#301) (379bfd3)

### Maintenance

- **visual-dev:** record production milestone verification (f4502c6)

## 0.30.0 (2027-01-01)

### Features

- **visual-dev:** source-native layout and design systems (8686965)

## 0.29.0 (2027-01-01)

### Features

- **runtime:** clarify local runtime recommendations (#297) (e4912d9)

### Fixes

- **export:** preserve large source archives (#295) (f747be0)
- **workspace:** improve console and terminal theme clarity (#296) (ca3549e)

### Maintenance

- **runtime:** publish architecture and compatibility replay (#298) (ac42cc8)

## 0.28.5 (2026-12-31)

### Fixes

- **workspace:** polish editor and recovery workflows (0d7dffc)

## 0.28.4 (2026-12-31)

### Fixes

- **runtime:** preserve imports and improve preview compatibility (4fef8d1)

## 0.28.3 (2026-12-31)

### Fixes

- **mcp:** preserve actionable companion errors (f898c51)

## 0.28.2 (2026-12-31)

### Fixes

- **home:** align project card actions (#286) (88847c5)
- **ai:** validate OmniRoute availability (#289) (45602a4)
- **preview:** preserve and validate stored snapshots (#287) (59e84e3)

### Maintenance

- verify four-view editing and document release workflow checks (#288) (c01b4a8)
- **quality:** record pre-launch closure gates (#290) (d239dd2)

## 0.28.1 (2026-12-31)

### Fixes

- require acknowledged preview storage writes (3509333)
- require acknowledged preview storage writes (16b24f6)

### Maintenance

- use a visible editor persistence marker (fac7bf4)

## 0.28.0 (2026-12-31)

### Features

- **vibe:** connect private OmniRoute routing policies (fd2a0e1)

## 0.27.3 (2026-12-31)

### Fixes

- open AI connections at root and personalize home greetings (a8fd3ed)
- open AI connections at root and personalize home greetings (fb1973d)
- **mobile:** streamline workspace and library interactions (4fe1186)
- **ci:** use the package manager version for mobile checks (7ed6004)
- **mobile:** restore preview sizing and dialog access (64610de)
- **mobile:** polish and fortify phone workspaces (26b155e)
- clarify mobile preview errors and add dogfood replay (f482a4f)
- fortify mobile preview storage and document dogfood (06e6300)
- fortify mobile preview and document expense dogfood (2293540)
- polish prelaunch home and workspace controls (4bdb79f)
- polish pre-launch home and workspace controls (b65c160)

### Maintenance

- exercise mobile tournament structures through editing (ed5907c)
- **mobile:** cover phone workflows and record visual evidence (2abd6f3)
- exercise mobile tournament structures through editing (73431b8)
- extract workspace guards and browser declarations (952967a)
- wait for mobile preview interaction readiness (378ab36)
- restore backup through the visible file chooser (61c6412)

## 0.27.2 (2026-12-30)

### Fixes

- hide unavailable views from view customization (10c2b34)
- improve mobile Simple Dev input and viewport sizing (5359dcb)
- use supported file language in visual document test (13e32c8)
- improve mobile Simple Dev input and viewport sizing (c2b55db)

### Maintenance

- record mobile input tournament and browser evidence (c3aa79e)
- record mobile input tournament and browser evidence (2ddf6e9)

## 0.27.1 (2026-12-30)

### Fixes

- **visual:** improve document discovery and direct creation tools (4af5895)

## 0.27.0 (2026-12-30)

### Features

- **auth:** invite sign-in on home without blocking local work (4ef3d1f)
- **visual:** add canvas creation and source inspection (6b0e4c1)

### Fixes

- **views:** share workspace view definitions with dropdown (8c80c2c)

## 0.26.1 (2026-12-30)

### Fixes

- fortify project migration and narrow visual workspace (4b034e8)
- preserve typed source in legacy project migrations (76d0f36)
- keep narrow visual panels within the workspace (315e549)

### Other changes

- Document router acquisition, provider evidence and release gates (bc587dd)
- Show default art for blank previews and open Visual Dev from views menu (5215dee)
- Improve Visual Dev layout editing and recover failed saves (59f3463)

## 0.26.0 (2026-12-29)

### Features

- **auth:** unify Runium profiles and linked sign-in (4ea8903)
- **visual-dev:** add source-native design workspace (543efae)
- ship Visual Dev workspace and account improvements (6ba49f9)
- **visual-dev:** complete bounded source editing core (690f3d7)
- **cloud:** add validated local file inventory and foundation design (36a1163)
- **cloud:** establish private cloud foundation inventory (6e58cd3)

### Fixes

- align view icons and account acceptance tests (3815c0f)

### Maintenance

- record built-in free AI authorization gate (bf79d67)
- record provider authorization inquiry (3555fe3)

### Other changes

- # Conflicts: (1d078df)
- #	docs/architecture/visual-dev-foundations.md (1d078df)
- #	docs/research/visual-dev-acquisition.md (1d078df)
- #	e2e/visual-dev-workspace.spec.ts (1d078df)
- #	src/components/Utilities/CodeStudioProjectControls.tsx (1d078df)
- #	src/runtime/visualDev/bridge.ts (1d078df)
- #	src/runtime/visualDev/operations.ts (1d078df)
- Merge Visual Dev and account release (#273) (6ba49f9)

## 0.25.0 (2026-12-29)

### Features

- refine Visual Dev inspector and rendered layers (62374e4)
- refine Visual Dev inspector and rendered layers (c07cf53)

### Fixes

- enable Visual Dev in the default view selector (6babb17)
- enable Visual Dev in the view selector (2ccb2d6)
- use pen tool icon for Visual Dev (f2025ff)
- use pen tool icon for Visual Dev (e341e3d)

## 0.24.0 (2026-12-29)

### Features

- integrate gated source-native Visual Dev workspace (6811d15)
- integrate gated source-native Visual Dev workspace (f1899bd)

### Fixes

- include source location in visual edit confirmation (ee981f1)
- keep integrated workspace within source size limit (f6838ee)

### Maintenance

- record Visual Dev verification results (a696f88)

### Other changes

- merge: sync Visual Dev with main (f9aa25d)

## 0.23.0 (2026-12-29)

### Features

- refine workspace discovery and development coordination (fe46968)
- refine workspace discovery and development coordination (850ed3d)

### Maintenance

- **collaboration:** record Vercel production verification (#268) (c8ca989)

## 0.22.0 (2026-12-29)

### Features

- add Protheus Labs brand affiliation (fb2832d)
- add Protheus Labs brand affiliation (8592534)

## 0.21.0 (2026-12-29)

### Features

- **mcp:** propose precise source text replacements (9fda3a8)
- **mcp:** merge precise source text replacements (d0b8dfe)

### Other changes

- Verified exact-head CI and version-only integrated tree on main 0.20.0; preserve branch protection and existing approval boundaries. (d0b8dfe)

## 0.20.0 (2026-12-28)

### Features

- **studio:** polish workspace and Vibe Code interactions (8c732ea)
- **studio:** merge workspace and Vibe Code polish (28c0660)
- add optional Runium account identity (36bfbde)
- add optional Runium account identity (65248f5)

### Fixes

- open library filters during lifecycle benchmark (a6ab579)

### Maintenance

- stabilize formatter editor input (d52b498)

### Other changes

- # Conflicts: (4c5cc29)
- #	docs/quality/cross-view-craftsmanship.md (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-capture-times.json (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1280-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1280-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1280-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1440-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1440-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1440-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1440-vibe-empty.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1920-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1920-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-1920-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-768-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-768-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-dark-768-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1280-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1280-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1280-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1440-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1440-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1440-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1440-vibe-empty.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1920-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1920-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-1920-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-768-pro-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-768-simple-dev.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/after-light-768-vibe-code.jpg (4c5cc29)
- #	docs/quality/evidence/cross-view-craftsmanship/candidate-interaction-times.json (4c5cc29)
- #	docs/quality/evidence/homepage-launch/03-fresh-dark.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/04-create.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/05-returning.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/06-library-grid.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/07-library-list.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/08-templates.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/09-import.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/10-returning-light.png (4c5cc29)
- #	docs/quality/evidence/homepage-launch/11-mobile-dashboard.png (4c5cc29)
- #	docs/quality/vibe-code-workflow-mastery-audit.md (4c5cc29)
- #	e2e/homepage-launch.spec.ts (4c5cc29)
- #	e2e/vibe-title-menu.spec.ts (4c5cc29)
- #	scripts/capture-homepage-launch.mjs (4c5cc29)
- #	src/components/HomeWelcome.tsx (4c5cc29)
- #	src/components/ProjectLibrary.tsx (4c5cc29)
- #	src/components/Utilities/CodeStudioVibeWorkspace.tsx (4c5cc29)
- #	src/components/Utilities/CodeStudioWorkspace.tsx (4c5cc29)
- #	src/components/Utilities/VibeInspectorPanels.tsx (4c5cc29)
- #	src/components/Utilities/codeStudioPlayground.css (4c5cc29)
- #	src/components/Utilities/vibeMobile.css (4c5cc29)
- #	src/components/projectLibrary.css (4c5cc29)

## 0.19.0 (2026-12-28)

### Features

- **visual-dev:** add source native editing foundations (#255) (f13ee4e)
- **mcp:** support scoped development and approved local Git changes (16a72d2)
- **collaboration:** integrate persistent agents and project intelligence (7ddc483)

### Fixes

- **autosave:** keep automatic history off the save path (35c0ad6)
- **git:** persist repository revisions before acknowledging operations (a4030f6)
- **git:** await durable filesystem writes before reporting success (1b1fcad)
- **git:** preserve incomplete legacy repository storage (ed55c00)
- **autosave:** keep automatic history off the save path (fc53837)
- **git:** await durable filesystem writes before reporting success (97a3c31)
- **studio:** unify cross-view visual treatments (151ba41)
- **studio:** keep workspace within source size limit (269d11d)
- **git:** rely on durable transaction for persistence (9a81b3b)
- **studio:** unify cross-view visual treatments (df0c6eb)
- **git:** restore transactional view flush barrier (1e42520)
- **studio:** preserve mobile workspace navigation and file browsing (cf55181)
- **studio:** restore resize hit targets and explorer regression coverage (564a2fa)
- **studio:** fortify integrated release regression coverage (4276b91)

### Maintenance

- unify neutral selection surfaces across Runium (da7c634)
- align selection checks with neutral theme tokens (2a74ad4)
- restore timers before resolving autosave conflict (e3df8a1)
- **bench:** record extended local agent comparison (34a178f)
- await competing draft persistence before choosing (b57f117)
- **git:** capture immediate reload durability failure (12d0479)
- align visual replay with pinned Node version (adb9aff)
- **git:** record production durability verification (3a42205)
- **git:** verify legacy migration and record final durability run (3e80c63)
- **git:** record hosted durability verification (3ff32fd)
- unify neutral selection surfaces across Runium (d30d5d9)
- **home:** refine workspace craftsmanship and interactions (6540b2e)
- **home:** record isolated library benchmark (6999b4f)
- **home:** refine workspace craftsmanship and interactions (d1928c2)
- **home:** record production rendering verification (505c6c9)
- **home:** record production rendering verification (685066b)
- **collaboration:** record production verification (217d6e5)
- **collaboration:** record hosted MCP round trip (12114da)
- **vibe:** align onboarding checks with current welcome (c4b8bc8)
- **studio:** verify self development survives reload and export (a1c5fa9)
- **studio:** make resource sampling portable across browsers (a0a50a2)
- **quality:** record integrated release verification and boundaries (1f0749c)
- **quality:** assess default browser skips and local results (a768fbb)
- **home:** refine typography and surface hierarchy (#262) (159984d)
- **quality:** record successful integrated browser replay (5d069d1)
- **evidence:** retain existing reference screenshots (ec7f03e)

### Other changes

- Merge extended benchmark evidence into autosave fix (ea29014)
- # Conflicts: (e7e46b1)
- #	AGENTS.md (e7e46b1)
- # Conflicts: (207eeec)
- #	docs/quality/durability-incidents.md (207eeec)
- #	e2e/shared-workspace-continuity.spec.ts (207eeec)

## 0.18.0 (2026-12-28)

### Features

- **home:** unify sidebar pages and improve discovery (54ec5b0)
- **home:** unify sidebar pages and improve discovery (80f9198)
- **vibe:** add conversation title menu and AI connection welcome (cc060e3)
- **home:** complete sidebar craftsmanship and lifecycle verification (789a9be)

### Fixes

- **dogfood:** verify current production navigation and readiness (00c1483)
- **dogfood:** verify current production navigation and readiness (5137d6c)

### Other changes

- Merge Vibe Code conversation menu and connection welcome (7b56316)

## 0.17.2 (2026-12-27)

### Performance

- **vibe:** preload workspace on view selector intent (08d5242)
- **vibe:** preload workspace on view selector intent (d8a8e6f)

### Maintenance

- **quality:** record Git transfer release verification (eea21a6)
- **quality:** record Git transfer release verification (f04c7fe)

## 0.17.1 (2026-12-27)

### Fixes

- **git:** explain oversized clone transfers (3cc8755)
- **terminal:** wait for a usable fit before painting prompt (f50ffe6)
- **dogfood:** replay current production import and autosave controls (b0c41b8)
- **git:** explain oversized clone transfers (d5ceb58)

### Maintenance

- **vibe:** record inspector release verification (417553b)

## 0.17.0 (2026-12-27)

### Features

- **vibe:** unify inspector presentation and continuity (08d5e7c)

### Fixes

- **connections:** repair Gemini Ollama and Antigravity marks (24e321d)
- **vibe:** restore light theme change title contrast (157ef60)

### Maintenance

- **vibe:** record current owner and public build identities (d33fd79)
- **vibe:** record compiled production smoke verification (62db64d)
- **dogfood:** exercise repeated full-repository sessions (df3551e)
- **vibe:** refine conversation workspace visual precision (10761d1)
- **vibe:** refine conversation workspace visual precision (c007951)

### Other changes

- # Conflicts: (cd4c2d3)
- #	docs/quality/vibe-code-workflow-mastery-siege.md (cd4c2d3)

## 0.16.2 (2026-12-27)

### Fixes

- **native:** close shutdown race and restore npm operations (cef267b)

## 0.16.1 (2026-12-27)

### Fixes

- **mcp:** distinguish server tool errors in results (f0d2557)

### Maintenance

- **vibe:** record successful 0.16.0 release acceptance (6651845)
- **vibe:** conclude workflow mastery release audit (e80f8db)
- **mcp:** verify Claude Code with isolated local model (68962e0)
- **mcp:** verify Claude Code with isolated local model (26fe66d)
- **mcp:** verify Claude change review and application (1940f75)
- **mcp:** verify Claude change review and application (9b505dc)
- **mcp:** verify Codex change review and application (965f5b3)
- **mcp:** verify Codex change review and application (06194b5)

## 0.16.0 (2026-12-27)

### Features

- **studio:** polish workbench and Vibe workflow continuity (f80566d)
- **studio:** polish workbench and Vibe workflow continuity (401b6d1)

### Fixes

- **studio:** finalize Pro Dev verification and review labels (947aef1)
- **settings:** prevent size containment from overlapping playground controls (549112c)
- **pro-dev:** keep search results accessible and verify sustained workflows (1aba75f)
- **vibe:** verify engineering handoffs and keep diagnostics readable (9c3a04a)
- **pro-dev:** use TypeScript diagnostics for editor markers (0c672b5)
- **editor:** retain parser diagnostics for configured script modes (593281b)
- **quality:** verify local Codex benchmark and refresh pairing (7f31eb0)
- **pro-dev:** verify hosted workbench and correct TypeScript diagnostics (be3bba1)
- **workspace:** finalize Vibe release audit and settings acceptance (822bcd1)
- **quality:** verify local Codex benchmark and refresh pairing (9f3fa3c)

### Maintenance

- **vibe:** conclude workflow mastery evidence report (a23220e)
- **vibe:** record deployment rate limit (f40ac99)
- **studio:** align navigation and save checks with workbench (eaed500)
- **pro-dev:** record production replay and release status (3f9e96e)
- **quality:** record verified release and deployment identities (e17843d)
- **studio:** verify current toolbar and preview controls (131db45)
- **vibe:** record current owner and public build identities (50de356)
- **vibe:** record compiled production smoke verification (0ffd418)
- **vibe:** audit merged deployment and record owner smoke (da58225)
- **quality:** record product readiness release verification (38a4ff2)
- **vibe:** verify live Vercel production workflows (fd1df7c)
- **vibe:** clarify existing file approval safeguards (0f3eb71)
- **workspace:** use current settings in Tailwind acceptance (44febbb)
- **studio:** open Tailwind configuration through project settings (724509c)
- **studio:** open current settings in Tailwind replay (93f3378)
- **studio:** fix Tailwind release settings navigation (8500c85)
- **pro-dev:** record deployed verification and release closure (78685af)
- **pro-dev:** record hosted verification and release closure (69f3112)
- **vibe:** select exact workspace navigation in draft replay (daf6b5f)
- **quality:** record Pro Dev commit validation results (8892557)
- **quality:** record Pro Dev commit validation results (d74d63d)
- **quality:** verify current production save indicator (80c8e37)
- **vibe:** disambiguate workspace navigation in draft replay (81e2853)
- **quality:** verify current production save indicator (29bcab7)

### Other changes

- # Conflicts: (00fc238)
- #	e2e/tailwind-acceptance.spec.ts (00fc238)
- # Conflicts: (283bd83)
- #	e2e/tailwind-acceptance.spec.ts (283bd83)
- Restore editor focus after Quick Open and measure keyboard diagnostics (6af7f1c)
- Restore keyboard editor handoff and record diagnostic timings (1af3a54)
- Record hosted keyboard and workbench verification (295b3a0)
- Record final hosted Pro Dev verification (e990652)

## 0.15.0 (2026-12-27)

### Features

- **studio:** load large project files on demand (3c5aa64)
- **studio:** load large project files on demand (80d3c05)
- **connections:** introduce guided contextual setup (a5690e0)
- **mcp:** add Antigravity setup and reset connection navigation (14943e8)
- **mcp:** add Antigravity setup and reset connection menu (7ec76f7)
- **code-mode:** add experimental read-only tool composition (8812222)
- **code-mode:** add experimental read-only tool composition (a3e2519)

### Fixes

- **workbench:** repair Pro Dev navigation and shared terminal rendering (0fcd157)
- **mcp:** preserve lazy editor state during agent reads (219e080)
- **test:** replay current MCP pairing and permission flow (222db13)
- **preview:** keep size controls above the preview surface (fe0880a)
- **workspace:** polish explorer menus, theme states and playground settings (5ba786d)
- **mcp:** preserve lazy editor state during agent reads (c14394b)
- **studio:** keep merged workspace within the line ratchet (396f9d2)
- **studio:** keep merged workspace within the line ratchet (8a4c6c3)
- **feedback:** support actionable private beta reports and audit readiness (be70e71)
- **feedback:** actionable beta feedback and product readiness audit (09b0242)

### Performance

- **studio:** record large project interaction replay (454e25a)
- **studio:** record large project interaction replay (767d3a6)

### Maintenance

- **quality:** record daily driver release verification (fd8f823)
- **quality:** record daily driver release verification (010c0c2)
- **quality:** formally close local development finalization (431afc3)
- **quality:** reconcile closure with on-demand hydration (eb35205)
- **studio:** match icon hovers to view accents (7712881)
- **studio:** match icon hovers to view accents (e958329)
- **quality:** record latest integration and deployment boundary (2b8bf3e)
- **home:** fade in homepage on load (a863e42)
- **home:** fade in homepage on load (4ba641b)
- **ai:** show official Gemini mark in provider menu (bc8d0f5)
- **ai:** show official Gemini mark in provider menu (a4efa58)
- **ai:** add provider and agent brand marks (e8861ed)
- **ai:** add provider and agent brand marks (f224c67)
- **ai:** use standalone Codex cloud glyph (46dde8f)
- **connections:** record visual evidence and verification (9524222)
- **ai:** use standalone Codex cloud glyph (8930b9d)
- **connections:** record final browser verification (2245fb7)
- **connections:** note latest upstream integration (0f78190)
- **quality:** formally close local development finalization (d8de5af)
- **connections:** remove trailing whitespace (8762f16)
- **mcp:** verify detached snapshot revision handling (a763309)
- **mcp:** replay protocol against large imported projects (0167509)
- **studio:** open package settings in returning workflow (c141ee2)
- **studio:** expand template settings in Nunjucks replay (3f9e998)
- **quality:** record idle performance and MCP verification (ba3e5a7)

### Other changes

- Polish Vibe workspace layout and expose build identity (2d9a398)
- # Conflicts: (04952c3)
- #	src/assets/brand/README.md (04952c3)
- #	src/components/Utilities/AiConnectionPanels.tsx (04952c3)
- #	src/components/Utilities/aiConnections.css (04952c3)
- # Conflicts: (25a9ed4)
- #	src/components/Utilities/AiConnectionPanels.tsx (25a9ed4)
- #	src/components/Utilities/aiConnections.css (25a9ed4)

## 0.14.0 (2026-12-27)

### Features

- redesign Vibe conversation workspace against visual target (1435911)
- redesign Vibe Code conversation workspace (96c3ef0)

### Fixes

- **workspace:** harden daily driver workflows (90f6351)
- **workspace:** harden daily driver workflows (f1f4694)

### Maintenance

- **quality:** record verified release and production results (c6eeaa9)
- **quality:** record verified release and production results (5f0a17d)
- **workspace:** wait for autosave in repository replay (8ff93d7)
- **vibe:** open inspection panels in browser replays (cd2caf0)
- **workspace:** wait for autosave in repository replay (120e55e)

## 0.13.1 (2026-12-26)

### Fixes

- **storage:** persist large projects incrementally (63584ae)
- **import:** reject ambiguous archive paths (121e532)
- **import:** retain authored dist files in portable archives (2be5ae4)
- **workspace:** preserve interactive template previews (b8b0eb6)
- **storage:** persist large projects incrementally (156099b)

### Performance

- **workspace:** index Explorer and incremental project saves (af065fe)

### Maintenance

- **workspace:** retain source size ratchet after integration (f3005c9)

## 0.13.0 (2026-12-26)

### Features

- **connectivity:** streamline GitHub, AI and MCP setup (50e6778)

### Fixes

- **vibe:** refine conversation hierarchy and change review (176978c)
- **studio:** flush resolved tab conflicts after save scheduling (b62de7a)
- **vibe:** refine conversation hierarchy and change review (2ec06c2)

### Maintenance

- **studio:** isolate conflict flush effect (dec2e7d)

## 0.12.0 (2026-12-26)

### Features

- **pro-dev:** add reusable tasks and engineering inspection (899cbf9)
- **vibe:** polish conversation activity and change review (7fab4c4)
- **pro-dev:** expand tasks and engineering inspection (fb5f48e)
- **vibe:** polish conversation activity and change review (5aad095)

### Fixes

- **pro-dev:** prevent Git selection during refresh (be38aa5)
- **pro-dev:** avoid duplicate current workflow results (91d4029)

### Maintenance

- **pro-dev:** verify power workflows and document runtime limits (f97a5bf)
- **vibe:** record verification and release evidence (b3fda8f)

### Other changes

- # Conflicts: (df5665e)
- #	src/components/Utilities/CodeStudioWorkspace.tsx (df5665e)
- # Conflicts: (ed17f13)
- #	src/components/Utilities/CodeStudioWorkspace.tsx (ed17f13)

## 0.11.1 (2026-12-26)

### Fixes

- **studio:** sync workflow access and live library previews (644a75b)
- finalize workspace navigation and local runtime safeguards (3eae538)
- finalize workspace navigation and local runtime safeguards (f37df7f)
- **studio:** sync workflow access and live library previews (5e0eb1a)
- **studio:** keep preview controls above animated surfaces (6ed31e4)
- **studio:** keep preview controls above animated surfaces (a5b306c)

### Maintenance

- **studio:** extract Pro Dev toolbar controls (7a4efd4)
- **studio:** extract Pro Dev toolbar controls (e8fd4ef)

## 0.11.0 (2026-12-26)

### Features

- **vibe:** refine workspace surfaces and toolbar architecture (dce0e41)
- **studio:** unify left sidebar wrappers, Light mode contrast, and 0.33s view transitions (2de1042)

### Fixes

- **workspace:** preserve shared state and gate stable releases (f0d3238)
- **workspace:** verify shared workspace continuity and release integrity (f39b89c)

### Maintenance

- **studio:** merge existing workspace toolbar architecture (63a0388)
- **preview:** verify failure reports with retained previews (4a293e5)
- **python:** wait for runtime sidebar after project creation (e8a1518)
- **vibe:** record integrated release verification (74210c0)
- **vibe:** record integrated release verification (3af231e)
- **dogfood:** scope restored editor assertion to its group (60e4205)
- **workspace:** merge shared workspace reliability integration (f39b89c)
- **python:** locate runtime panel across workbench layouts (188d696)
- **python:** merge runtime panel locator correction (0900dce)
- **python:** locate runtime panel across workbench layouts (0900dce)

### Other changes

- merge: reconcile shared reliability with current main (93c8b0d)

## 0.10.0 (2026-12-26)

### Features

- **vibe:** organize tasks and preserve thread context (f5c7321)
- **pro-dev:** improve workbench navigation and search (6172ec6)
- **vibe:** verify reviewed local edits and workspace continuity (03d3345)
- **vibe:** reuse coordination tasks and verify workspace interactions (837dead)
- **vibe:** support precise reviewed text replacements (33c697d)
- **vibe:** organize tasks and preserve thread context (6d0d05f)
- **pro-dev:** improve workbench navigation and search (f61ed4e)

### Maintenance

- **vibe:** record replacement blockers and integration boundaries (11400eb)
- **python:** keep runtime controls in the active sidebar (8034a5e)
- **vibe:** verify bounded reviews of local project sources (a3e781b)
- **vibe:** record final verification results (8761da8)

### Other changes

- merge: reconcile local parity workbench changes (6187e17)
- # Conflicts: (0854ebf)
- #	src/components/Utilities/CodeStudioVibeWorkspace.tsx (0854ebf)
- #	src/components/Utilities/codeStudioVibePresentation.tsx (0854ebf)
- #	src/runtime/nativeLocalAi.ts (0854ebf)

## 0.9.0 (2026-12-26)

### Features

- **studio:** add type navigation and browser terminal commands (9cb0ce6)

### Fixes

- **export:** omit known secret files from portable project exports (75b15a9)
- **workbench:** preserve sidebar and restore legacy layouts (846c748)
- **studio:** reconcile equivalent agent revisions and viewport panels (6e28b1e)
- **studio:** persist resolved drafts and verify repository edits (b3ca95b)
- **home:** replay project creation and mobile navigation (22c0b2f)
- **home:** use the current backup import in benchmarks (df4210f)
- **studio:** restore workspaces and strengthen local development workflows (84b3e4c)

### Maintenance

- **parity:** record local runtime and repository verification (b549572)
- **a11y:** audit settled reduced-motion surfaces (703c55e)
- **studio:** retry concurrent agent revisions and validate stale hashes (eb1a16a)
- **studio:** wait for autosave before reloading a closed panel (37f32e3)

## 0.8.0 (2026-12-26)

### Features

- **vibe:** establish local collaboration foundations (75c1eb8)

## 0.7.0 (2026-12-26)

### Features

- **vibe:** polish conversation navigation and preserve inspection state (18bfdaa)
- **vibe:** polish conversation navigation and inspection continuity (afe98b2)

## 0.6.0 (2026-12-26)

### Features

- **studio:** unify left sidebar wrappers, Light mode contrast, and 0.33s view transitions (#180) (ae44b46)

## 0.5.4 (2026-12-26)

### Fixes

- **theme:** migrate Vibe workspace tabs/changes, Console bar, and URL pill to tokens (#171) (0ddc0f6)

## 0.5.3 (2026-12-26)

### Fixes

- **theme:** wire Dockview tab/header text contrast to semantic tokens (#168) (89a3014)

## 0.5.2 (2026-12-26)

### Fixes

- **theme:** complete Light mode baseline for remaining bars and active row (#165) (8cbd72f)

## 0.5.1 (2026-12-26)

### Fixes

- **theme:** migrate activity bar, utility panels, and overlays to tokens (#163) (3f671ad)

## 0.5.0 (2026-12-26)

### Features

- **studio:** add restrained view-transition polish and reduced-motion support (#162) (7d76e1f)

### Fixes

- **theme:** migrate Explorer and editor tab rules to semantic tokens (#161) (c41b514)

## 0.4.1 (2026-12-26)

### Fixes

- **theme:** default app appearance to system instead of dark (#160) (3d37127)

## 0.4.0 (2026-12-26)

### Features

- **vibe:** default chat to 50% width and align user bubbles right (#159) (b4fc104)

## 0.3.1 (2026-12-26)

### Fixes

- **theme:** map Dockview workbench theme variables to semantic tokens (#158) (037d703)

## 0.3.0 (2026-12-26)

### Features

- **studio:** default development view to Advanced Dev unless specified (#156) (9e98ce0)

### Fixes

- **theme:** migrate Vibe Code CSS surfaces and borders to semantic tokens (#155) (970e000)
- **theme:** migrate core IDE shell in codePlayground.css to semantic tokens (#157) (6a82bbb)

## 0.2.1 (2026-12-26)

### Fixes

- **studio:** unify theme ownership, restore typecheck, and add e2e coverage (#154) (377852f)

## 0.2.0 (2026-12-25)

### Features

- **design:** add semantic light/dark theme tokens and preference store (0b3d17b)
- **design:** migrate primitive UI styles to tokens and add Appearance settings (bfb2bbb)
- **home:** align neutral palette tokens and streamline Overview layout (2c91307)
- **home:** add Integrations page, categorized Settings, and sidebar footer (546d593)
- **ui:** replace loading text with shared theme-aware RuniumSpinner (7287c5c)
- **home:** unify desktop shell into full-height sidebar and refine nav focus (7f78ab3)
- **home:** redesign Import page as compact actionable rows (4e8c59d)
- **home:** refine Templates descriptions and icons (a7db191)
- **settings:** replace nested Settings nav with dedicated sidebar shell (c0203de)
- **design:** bind Studio shell and editor surface to semantic theme tokens (3bc16dc)
- **design:** add semantic light/dark theme tokens and preference store (3041799)
- **design:** bind Studio shell and editor surface to semantic theme tokens (93ee50a)
- **profile:** add local developer profile, Git identity, view prefs, and export (83d2d51)
- **profile:** add local developer profile, Git identity, view prefs, and export (2e4bae8)
- **vibe:** reuse Advanced Dev Explorer panel in Source tab (167340a)
- **vibe:** allow 75% chat panel width and center composer with 720px max width (ae06efb)
- **simple-dev:** add configurable panel layout model and persistence (Stage 1) (907242b)
- **simple-dev:** wire dynamic configurable editor panels and file picker (Stage 2) (c2cdb8b)
- **simple-dev:** wire layout preset switcher (Stage 3) (080edb5)
- **profile:** add sidebar profile dropdown menu and polish Settings inputs (48071ea)
- **toolbar:** add hamburger menu inside mode switcher to toggle visible views (b9f63d2)
- **vibe:** reuse Advanced Dev Explorer panel in Source tab (5811a8a)
- **simple-dev:** add configurable panel layout model and persistence (Stage 1) (e71bbe8)
- **profile:** add sidebar profile dropdown menu and polish Settings inputs (0aa6444)
- **toolbar:** add hamburger menu inside mode switcher to toggle visible views (194a653)
- **coord:** Development Coordination board and overview polish (cycle 1) (#120) (89d98b6)
- **studio:** unify bottom panel labels and tighten Console/Tests chrome (#138) (d372679)
- **terminal:** merge search bar into session actions row (#139) (8048850)
- **integrations:** add Supabase connection manager and Home card (#145) (83938e9)
- **import:** add unified import policy and metadata scanner (#152) (a7018b2)
- **import:** filter disposable caches before checking folder import limits (#153) (f0312c9)

### Fixes

- **home:** align Development heading, polish Integrations copy, and restore View library (1b80603)
- **home:** show mobile menu toggle and prevent sidebar footer truncation (ff22503)
- **ui:** replace remaining plain-text loading states with RuniumSpinner (a6a5044)
- **editor:** keep tab close button inside cell and lighten glyph only on hover (7a0cb5b)
- **toolbar:** remove redundant Save button from dev view header (0abbcf1)
- **ui:** replace remaining plain-text loading states with RuniumSpinner (2885c7d)
- **toolbar:** remove redundant Save button from dev view header (5fe7033)
- **vibe:** force composer alignment centered in flex and grid chat layouts (c90e07e)
- **toolbar:** move viewPrefs state out of useEffect in CodeStudioProjectControls (05cc88d)
- **toolbar:** move viewPrefs state out of useEffect in CodeStudioProjectControls (72c4b17)
- **vibe:** pass explorer panel type instead of files to renderWorkbenchPanel (1fc25c0)
- **vibe:** pass explorer panel type instead of files to renderWorkbenchPanel (550f08a)
- **workbench:** remove redundant Save layout button (e85753f)
- **workbench:** remove redundant Save layout button (b2cb6b7)
- **terminal:** remove permanent footer banner and idle runtime label (684c084)
- **terminal:** remove permanent footer banner and idle runtime label (ceb7650)
- **workbench:** remove left border indicator on selected activity bar items (844d97a)
- **workbench:** remove left border indicator on selected activity bar items (64ef380)
- **workbench:** bump layoutVersion so new default bottom panel height applies (#140) (1bc9a36)
- **studio:** read latest projectsRef snapshot when clicking Run (#141) (fe7f1f1)
- **studio:** close views menu on outside click or Escape (#142) (a68da58)
- **ci:** unblock stable semver when browser validation fails (#148) (c32ff95)
- **import:** classify dotfiles, env variants, and repo metadata as text (#147) (b96e520)
- **editor:** stop falling back to JavaScript mode for unknown text files (#150) (79344ab)
- **import:** report actual file counts, sizes, and profile limits in errors (#151) (ca3d8b6)
- **ci:** unblock semantic-release when production typecheck fails (#149) (60287b0)

### Maintenance

- **ci:** add 2000 LOC source-file ceiling ratchet script (02dfa76)
- **ci:** run file-size ratchet check in validate workflow (10f3574)
- **design:** add Advanced Dev UX capability matrix and terminal audit (60a419f)
- **ci:** add 2000 LOC source-file ceiling ratchet script (88e0761)
- **parity:** add local parity closure report for fe7f1f1 (#143) (1ac5538)
- **terminal:** add browser CLI compatibility matrix (#144) (b3109ee)
- **quality:** add Alpha to Private Beta product maturity register (#146) (06949ac)

## 0.1.1 (2026-12-25)

### Fixes

- **workbench:** keep catalog panels in the viewport and open files from the explorer icon (#108) (85c00fb)
- **explorer:** fortify keyboard focus, rename validation, and path normalization (#104) (83b0b90)
