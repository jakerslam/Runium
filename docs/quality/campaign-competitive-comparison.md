# CodePen 2.0 comparison

## Access and method

Public CodePen documentation was reviewed on 2026-12-22. A fresh Chromium visit to the CodePen editor returned HTTP 403 with a challenge page and no editor controls. No authenticated CodePen session was available. The comparisons below are documentation-based. No CodePen task times or interaction counts were measured.

## Representative tasks

| Task | Runium evidence | CodePen documentation |
| --- | --- | --- |
| Create and edit | The local portfolio ZIP was imported, its stylesheet opened with Quick Open, edited and previewed. The source ZIP was downloaded and checked. | Files and Blocks are available in the editor. [Editor changes](https://blog.codepen.io/docs/what-changed/) |
| Configure processing | Supported file extensions trigger browser processors. The compiler review covers configuration precedence and browser-safe limits. | Extensions and configuration files can trigger Blocks. Inline processing uses specific elements and language attributes. [Blocks](https://blog.codepen.io/docs/pens/blocks/) · [Inline processing](https://blog.codepen.io/docs/pens/blocks/inline-block-processing/) |
| Dependencies | Package metadata and browser import maps support compatible ESM packages. Flat locks reject incompatible versions. | Client-side packages use import maps. Build-time packages can be installed for Blocks and types. [Build-time packages](https://blog.codepen.io/docs/pens/packages/build-time-packages/) |
| Preview | The candidate supports project-scoped same-origin detached preview reconnection after a workspace reload. | Live View uses a stable hosted preview URL and supports other devices under the documented plan conditions. [Live Preview](https://blog.codepen.io/docs/live-view/) |
| Recovery | Named snapshots can be compared, previewed, restored with a recovery checkpoint, or forked locally. | Saved versions correspond to builds, with hosted version history and rollups. [Versions](https://blog.codepen.io/docs/pens/versions/) |
| Assets and embeds | Local binary assets and references travel in ZIPs. A separate-origin classroom host exercises embedded source, preview and theme. | CodePen supplies hosted asset services and configurable embeds. [Embeds](https://blog.codepen.io/docs/embeds/) |
| Sharing and publishing | Snapshot links, source/build ZIPs and user-owned GitHub Pages publishing have different ownership and size boundaries. | Hosted Pen links and deployment depend on CodePen accounts and plan features. [Sharing](https://blog.codepen.io/docs/pens/sharing/) |

The Runium portfolio replay used import, Quick Open, edit, save, snapshot and export. It did not publish the personal portfolio. A controlled, authenticated CodePen replay remains necessary for comparative timings and interaction counts.
