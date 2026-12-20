# Native Git workflow

Open Git in Simple Dev or the Git panel in Advanced Dev. Connect to GitHub using a fine-grained token with repository Contents read/write permissions (public clones may omit it). Clone creates a new project with a shallow, single-branch Git history. Local staging, commits and branch operations use the same IndexedDB-backed isomorphic-git repository as fetch, fast-forward pull and push. Push is explicit, non-force, and checks the remote SHA afterward. Reload the panel and re-enter credentials when needed.

The `/api/git` Vercel function forwards only GitHub smart HTTP endpoints, with bounded request/response sizes and timeouts. Deploy the function alongside the frontend; static-only hosting and the Vite dev server alone cannot serve it. Tokens pass through this trusted endpoint to GitHub and are not persisted. Production operators must configure function security, logging and abuse controls. A GitHub App is a future option, not implemented.

Legacy REST source imports have no Git history: clone into a new project and manually copy edits. Pull currently requires a clean tree and supports fast-forward only; divergent histories require a local merge branch and the existing text conflict editor. Remote merge conflict integration, per-file remote resolution, full history/other branches, tags, LFS, submodules and large repositories remain incomplete. The clone limit is 25 MiB per transfer. Browser storage can be evicted; export a backup.

Live GitHub push verification requires an explicitly authorized disposable repository and token. No such credentials are bundled. Do not use production branches for destructive testing.

The clone dialog optionally requests full history, branches and tags, still subject to transport limits. Fetch origin, then preview its merge to inspect conflicts and resolve individual text files using the existing merge editor. Merge requires a clean committed worktree and author identity. Delete-branch support refuses unmerged branches. Storage estimates cover the entire browser origin, not just Git.

A disposable local bare-remote regression verifies real Git commit ancestry, push SHA, fetch and fast-forward with isomorphic-git and native Git. This does not verify the deployed Vercel transport or GitHub authorization. Ahead/behind counts are computed from locally available history; shallow clones may undercount until full history is fetched.
