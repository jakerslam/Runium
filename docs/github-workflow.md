# Runium GitHub Workflow & `/api/git` Gateway

Runium uses `isomorphic-git` with `LightningFS` (IndexedDB-backed) in the browser and a lightweight Vercel Serverless Function (`api/git.ts`) to proxy GitHub Smart HTTP requests.

## Gateway Security & Limits

- **Allowed endpoints:** Only `https://github.com/<owner>/<repo>.git/{info/refs,git-upload-pack,git-receive-pack}`.
- **Method & redirect safety:** `GET` only for `info/refs`, `POST` only for `git-upload-pack` / `git-receive-pack`, `redirect: "error"`.
- **Same-origin & caching:** Cross-origin `Origin` headers are rejected (`403`); responses include `Cache-Control: no-store`, `Pragma: no-cache`, and `Vary: Authorization`.
- **Payload limit:** `4 MiB` (`MAX_GIT_TRANSFER_BYTES`) to stay within Vercel's `4.5 MiB` serverless request/response body limit.
- **Rate limit & timeout:** `60` requests/minute per client IP (`429`) and `55 s` upstream timeout (`504`).

## Deployment Blocker

Vercel deployment (`vercel` CLI / account authorization) is not configured in this environment. To deploy:
1. Install and authenticate Vercel CLI (`vercel login`) or connect the GitHub repository in the Vercel dashboard.
2. Deploy with Vite build output (`dist/`) and `api/git.ts` serverless function.
