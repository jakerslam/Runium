# Data integrity incidents

| Incident | Severity | Observation | Reproduction and cause | Fix and regression | Release and independent retest |
| --- | --- | --- | --- | --- | --- |
| Git history after immediate refresh | P0 | Dot reported losing two acknowledged local commits after refreshing immediately. Source survived. | Chromium reproduced an uninitialized repository after a successful commit. LightningFS deferred its directory map while file transactions had already completed. See [autopsy](git-durability-autopsy.md). | Revision-checked transactional Git storage, immediate reload and native export tests. | Integrated at 3e80c63. Chromium hosted smoke passed on Vercel and GitHub Pages. Independent retest remains outstanding. |
| Git operation fails after copy-on-write migration | P1 | Browser regression at 97a3c31 showed Source Control initialization failing with `flush is not a function`. No successful commit was acknowledged in this reproduction. | The caller still invoked LightningFS's flush on the new in-memory transaction view. | Commit `9a81b3b` removes obsolete flush calls; the outer durable wrapper awaits its IndexedDB transaction. Git durability and immediate-reload checks passed. | Local Chromium production preview also passed immediate reload, commit, branch and archive verification after updating the acknowledgement matcher. Independent hosted retest outstanding. |

Record the original observation separately from confirmed evidence. Include the build identity, browser, affected data, recovery limitations and retest result for each incident.

## Git initialization failed before persistence

The MCP integration replay found that the durable Git adapter still called
the old filesystem's flush method. The new filesystem has no such method.
Initialization failed before the transaction could persist HEAD. The wrapper
now relies on withDurableStudioGit to commit the transaction before returning.
The browser integration replay stages and commits through approved MCP
operations, immediately reloads, exports the repository and verifies HEAD,
file contents and git fsck using native Git. This is a local reproduction.
