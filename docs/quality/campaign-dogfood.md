# Portfolio dogfood

A standalone Jacob Haslam portfolio was created in a separate local Git repository. It has no public remote or deployment. The site includes an introduction, project-based experience, four case studies, engineering practice, experiments and a public GitHub contact link. It avoids unverified employment credentials and labels early-stage and paper-trading work. Project descriptions were checked against the public Runium, HexLand, PQTS and Market Demand Analyzer repositories.

## Workflow

The portfolio source was imported as a ZIP into a fresh local Runium browser session. Advanced Dev Quick Open found the stylesheet, an edit was made in the editor, Simple Dev displayed the rendered site, a snapshot was saved, and the project was switched through Vibe Code and back to Advanced Dev. The source ZIP was downloaded and its files and the edited stylesheet were checked. A build ZIP was also exported and its generated HTML hash matched the build manifest. Project-wide search, the format command and the local Git initialization entry were inspected. The browser filesystem terminal ran `ls`. The local repository contains the finished standalone site.

The portfolio was also served independently on loopback and checked at 1440px and 390px. Project filtering, case-study navigation, image loading and document width were verified with Chromium. No browser errors were observed. The Runium workspace screenshot depicts the public app and the HexLand image comes from its public repository.

## Friction and boundaries

- Importing left Project Options open over the editor. The candidate now closes the popover when a file is selected.
- A terminal opened in a short diagnostics group with only one visible output line. The candidate expands that group on terminal activation and increases the default group height. The replay then showed the file listing.
- A first editing replay targeted the wrong visible editor. Quick Open and a file-specific locator made the intended file explicit. Review the active file before editing in a multi-pane layout.
- Snapshot links have a bounded payload and remain fixed after later edits. The candidate explains this and points to ZIP export when a link or clipboard operation fails.
- The portfolio has no runtime dependency, remote Git or publishing requirement. It was not published. Live AI generation was not exercised without an authorized provider.
- The local repository and its screenshots remain separate from Runium. Only this workflow report is included here.

## Final quality closure continuation — 2026-12-22

### Framework project: Market Lens

The saved browser-local **Market Lens — MarketDemand demo** is a React + TypeScript, multi-component market research utility. It uses the React starter packages, an inspectable bundled sample fixture, city and industry selectors, persistent filter state, tables and a responsive layout. It runs locally in the browser and clearly labels sample records and heuristic estimates.

- In Runium, selected **Fitness / Lehi** and verified the preview showed 82,000 population, 2 sample listings, 41,000 residents per listing and an 8.2× heuristic ratio.
- Saved and reopened the project in a fresh Runium tab; the selected industry/location restored and the History panel contained three snapshots.
- At a 375px preview width, the document measured 375px with no horizontal overflow. The page was 1,884px tall.
- Switched the project to Tailwind v4 Build-time CSS and verified a generated utility class in the preview stylesheet. The latest full browser acceptance measured 205.9ms for the first compiler run and 7.4ms for a changed-source build; both emitted a 50,177-byte artifact including its inline source map. This is one Chromium sample, not a hardware benchmark.
- React dependencies and the CSS pipeline compiled without Problems. No live AI provider was configured or claimed.

### Portfolio continuation

The standalone portfolio is a separate local repository. Its filter had hidden cards but left separately rendered case-study `<details>` visible. The local repository fix synchronizes those elements, announces the visible count, and opens/reveals a hidden case study when its hash is visited. A real Chromium page on loopback was checked at 1440px and 390px: `tool` showed 1 of 4 projects, `research` showed 3 of 4, `all` showed 4 of 4, and a direct `#hexland` route opened the case study and selected `research`. Local commit `8515cda` contains the fix and README update. The regenerated standalone archive passes `unzip -t`. The local site was not published.

I imported the portfolio archive through Advanced Dev’s visible **Import ZIP** flow in a controlled Playwright browser. Choosing **replace** resolved the default project’s `index.html` collision. The preview loaded the portfolio and its local images; `tool` and `research` filters showed 1 and 3 of 4 projects, and matching case-study details followed the filter. This replay exposed the JavaScript diagnostics defect in R8; after the Runium fix, the Problems pane showed “No problems found.” The filter changes were authored in the separate portfolio repository and replayed in Runium; they were not authored in the Runium editor during this continuation. The connected CUA browser still lacked `window.showDirectoryPicker` and its own file picker remained permission-gated; no browser permissions were changed.

### Closure defects fixed

- `downloadArchive` previously revoked its Blob URL immediately after clicking the download link. It now waits one second. Browser acceptance awaits the ZIP and unpacks `index.html` to prove the browser received the source.
- Project Options could cover Explorer controls and had no outside-pointer dismissal. It now dismisses when a pointer lands outside the popover, while preserving actions in the portaled template dropdown and dialog. Acceptance verifies an exposed Save click closes the popover, after which the Explorer create menu opens.
- Tailwind v4 build output now carries a valid v3 inline source map with authored CSS content and tested CSS-source mappings. Candidate names extracted from HTML/TSX still lack exact source positions because the scanner returns strings rather than location-bearing candidates.

The [friction register](real-world-friction-register.md) includes reproductions, impact, root causes, fixes, regression coverage and external gates. Remaining production verification must replay the exact merged commit; local acceptance alone is not live proof.

The final local checks passed **320 unit tests across 73 files**, typechecking, a production build and **101 browser tests**; one GitHub remote test skipped because credentials were unavailable. The suite now defaults to two Chromium workers after five-worker runs timed out on this machine while heavy compiler/WASM workflows competed. The final run exercised 50 view switches, 30 resizes, 30 menu cycles, 20 maximize/restore cycles, 20 Dockview rearrangements and 20 nested splits. Fresh built-preview performance samples are in [campaign performance](campaign-performance.md).
