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
