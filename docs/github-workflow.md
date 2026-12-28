# Runium GitHub Workflow & `/api/git` Gateway

Runium uses `isomorphic-git` with `LightningFS` (IndexedDB-backed) in the browser and a lightweight Vercel Serverless Function (`api/git.ts`) to proxy GitHub Smart HTTP requests.

## Gateway Security & Limits

- **Allowed endpoints:** Only `https://github.com/<owner>/<repo>.git/{info/refs,git-upload-pack,git-receive-pack}`.
- **Method & redirect safety:** `GET` only for `info/refs`, `POST` only for `git-upload-pack` / `git-receive-pack`, `redirect: "error"`.
- **Same-origin & caching:** Cross-origin `Origin` headers are rejected (`403`); responses include `Cache-Control: no-store`, `Pragma: no-cache`, and `Vary: Authorization`.
- **Payload limit:** `4 MiB` (`MAX_GIT_TRANSFER_BYTES`) to stay within Vercel's `4.5 MiB` serverless request/response body limit.
- **Rate limit & timeout:** `60` requests/minute per client IP (`429`) and `55 s` upstream timeout (`504`).

## Browser-local Git persistence

A successful Git mutation is acknowledged only after the existing LightningFS
`promises.flush()` operation completes. LightningFS 4.6.2 (MIT) debounces its
filesystem metadata, so awaiting isomorphic-git alone does not ensure new
refs and objects are reachable after an immediate reload. The [upstream
isomorphic-git browser guidance](https://github.com/isomorphic-git/isomorphic-git#using-isomorphic-git-in-a-browser)
also recommends a flush after Git operations. The pinned package exposes
this public API; no new dependency or database migration is needed.

This is a completion boundary, not full crash-atomicity for a Git operation
interrupted before acknowledgement. A storage/flush error does not report
success. A remote push may already have happened if its subsequent local
persistence fails; inspect/fetch the remote rather than retrying blindly.

See [issue #250](https://github.com/jakerslam/Runium/issues/250). The
critical workspace browser smoke reloads at the exact moment the commit or
branch success message appears, verifies history and a clean working
tree, and checks exported refs and commit objects. It uses disposable
projects and does not push or require credentials.

## Local development

The Vite development server mounts the same `api/git.ts` handler at `/api/git`. Browser Git requests therefore use the same allowlisted GitHub Smart HTTP operations, origin checks, payload cap, rate limiting, and timeout locally as on Vercel. Authentication is forwarded only to GitHub; the local handler does not persist credentials. This route is development-only and is not bundled into the static client.

## Real repository acceptance

`e2e/github-real-git.spec.ts` is a gated Playwright acceptance test for a disposable repository. It is skipped unless both `RUNIUM_GITHUB_TEST_TOKEN` and `RUNIUM_GITHUB_TEST_BRANCH` are set. The credential is passed only into the browser test process and is not included in test output or source. The verified workflow uses a private test repository and covers a full-history clone, a real local commit and push, a remote-only commit and fast-forward pull, a controlled same-file conflict, manual conflict resolution, push of the two-parent merge commit, and IndexedDB history/worktree recovery after page reload. The temporary branch is deleted after verification.

The live acceptance used a small repository. The deployed gateway is limited to 4 MiB in each request/response to remain within the current Vercel function payload ceiling; larger Git packs are not yet supported through this gateway and must fail without claiming synchronization. This remains a compatibility limit for larger repositories.

## Deployment Blocker

Vercel deployment (`vercel` CLI / account authorization) is not configured in this environment. To deploy:
1. Install and authenticate Vercel CLI (`vercel login`) or connect the GitHub repository in the Vercel dashboard.
2. Deploy with Vite build output (`dist/`) and `api/git.ts` serverless function.
