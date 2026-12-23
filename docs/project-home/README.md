# Runium Home and project library

## Design decision

The supplied Replit reference informed the persistent navigation, restrained surfaces, project cards and local-storage language. The implementation uses Runium colors and the existing Studio controls.

The three rendered studies are in [evidence](./evidence/). The compact grid was selected for the main Library because it exposes more projects at once while retaining a visual identifier. The wide cards offered more space for images but reduced discovery density. The row study was efficient for scanning and became the alternative list view. The actual application was reviewed at 1440 × 900 and 390 × 844 using the same six-project fixture.

Reference material

- [Replit projects](https://docs.replit.com/pt/references/projects-and-artifacts/projects) informed project discovery and organization.
- [CodePen Your Work](https://blog.codepen.io/docs/getting-around/your-work/) informed project management and discovery.
- [VS Code workspaces](https://code.visualstudio.com/docs/editing/workspaces/workspaces) informed per-workspace restoration and recent navigation.
- [Linear favorites](https://linear.app/docs/favorites) informed compact personal shortcuts.
- [Figma navigation](https://help.figma.com/hc/en-us/articles/360039831974-Explore-the-navigation-bar-and-left-sidebar) informed the sidebar and file browsing hierarchy.

## Architecture and navigation

Home uses hash routes under `#/home/` for Overview, Library, Import, Templates, Trash and Settings. Studio links use `#/studio/<local-id>`. Existing `/projects` links continue to work on static hosts. The root retains its existing Studio behavior and shared/embed links remain compatible. The Studio logo opens the Library. The existing Studio switcher remains available.

The canonical project store remains IndexedDB. A disposable localStorage index contains names, file paths, package names and Git metadata, without file contents. Existing projects are indexed on first access. Source is loaded for operations that need it. Library metadata migrates the previous localStorage format in place. Existing project-specific Studio preferences and layouts remain keyed by project ID.

Projects can be moved to folders, favorited, archived, trashed, restored and permanently deleted with confirmation. ZIP and source export use the existing archive utilities. Workspace backups and project backups use the existing portable format. Imports create new IDs. Public Git clones use the existing bounded Git transport. Folder import depends on browser directory selection support.

## Evidence

- [Before](./evidence/01-before.png)
- [Library grid](./evidence/02-library-grid.png)
- [Project menu](./evidence/03-project-menu.png)
- [List view](./evidence/04-library-list.png)
- [Overview](./evidence/05-overview.png)
- [Templates](./evidence/06-templates.png)
- [Import](./evidence/07-import.png)
- [Studio navigation](./evidence/08-studio-home-link.png)
- [Mobile library](./evidence/09-mobile.png)
- [Empty library](./evidence/10-empty.png)
- [Compact study](./evidence/study-compact.png), [wide study](./evidence/study-wide.png), [row study](./evidence/study-row.png)

Run `node scripts/project-home-design-studies.mjs` to render the studies. With the dev server on port 5192, run `node scripts/project-home-evidence.mjs` for application evidence. Set `BASELINE_URL` to the old server to capture the before screen.

## Performance

[Measured results](./benchmark.json) cover 0, 1, 10, 50, 100 and 500 lightweight projects. Run `node scripts/project-home-benchmark.mjs` against the dev server to repeat. Measurements include browser automation overhead and are single samples. The index for 500 fixture projects was approximately 129 KB. The 500-project grid is currently rendered without virtualization. Large source-heavy projects and thumbnail memory need further measurement.

## Limitations

Automatic preview screenshots are not generated. Users can add or remove a local, resized custom thumbnail. Library metadata and folders are browser-local and are not included in existing source/workspace backup formats. Browser storage can be cleared and persistence requests may be denied. Git authentication remains in Studio. Root links retain Studio compatibility, while the Home experience is reachable through the Studio logo and Home action.
