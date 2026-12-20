# Git & GitHub Browser-Native Parity

Status legend:
- **Real GitHub verified**: Exercised against a live GitHub repository through `/api/git`.
- **Locally verified**: Verified via Vitest unit/protocol tests.
- **Browser verified**: Verified in Playwright Chromium.
- **Hosted deployment verified**: Blocked on Vercel CLI/account authorization (`vercel` CLI not installed/authenticated).

| Capability | Runium Implementation | Status | Evidence / Limitations |
| --- | --- | --- | --- |
| `/api/git` smart HTTP gateway | `api/git.ts` | Locally verified + Real GitHub verified | Hardened: same-origin check, 4 MiB payload cap (Vercel 4.5 MiB limit), 60 req/min rate limit, `no-store`, `redirect: "error"`, 55 s timeout. Hosted Vercel URL pending account auth. |
| Clone (shallow & full) | `isomorphic-git` + `LightningFS` | Real GitHub verified + Locally verified | Tested against private `jakerslam/runium-git-e2e-test` via `/api/git`. |
| Stage, commit, push | `codeStudioGit.ts` + `/api/git` | Real GitHub verified + Locally verified | Remote commit SHA independently confirmed via `gh api`. |
| Fetch, pull, ahead/behind | `codeStudioGit.ts` + `/api/git` | Real GitHub verified + Locally verified | Fast-forward pull of upstream commits verified against GitHub. |
| Branching & merge preview | `codeStudioGit.ts` + `CodeStudioGitPanel.tsx` | Locally verified | `codeStudioGitProtocol.test.ts` covers ancestry & merge; no automatic force-push. |
| Conflict resolution | `CodeStudioGitPanel.tsx` | Implementation complete | Text conflict resolution UI; binary/LFS/submodule conflicts unsupported. |
| Token isolation | Scoped PAT in memory/session | Implementation complete | Tokens excluded from project files, exports, share links, and compiler workers. |
| Git LFS, submodules, symlinks | Not implemented | Deferred | Browser `LightningFS` + serverless 4 MiB gateway cannot support arbitrary LFS/submodules. |
