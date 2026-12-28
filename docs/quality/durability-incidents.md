# Data integrity incidents

| Incident | Severity | Observation | Reproduction and cause | Fix and regression | Release and independent retest |
| --- | --- | --- | --- | --- | --- |
| Git history after immediate refresh | P0 | Dot reported losing two acknowledged local commits after refreshing immediately. Source survived. | Chromium reproduced an uninitialized repository after a successful commit. LightningFS deferred its directory map while file transactions had already completed. See [autopsy](git-durability-autopsy.md). | Revision-checked transactional Git storage, immediate reload and native export tests. | Integrated at 3e80c63. Chromium hosted smoke passed on Vercel and GitHub Pages. Independent retest remains outstanding. |

Record the original observation separately from confirmed evidence. Include the build identity, browser, affected data, recovery limitations and retest result for each incident.

## Git initialization failed before persistence

The MCP integration replay found that the durable Git adapter still called
the old filesystem's flush method. The new filesystem has no such method.
Initialization failed before the transaction could persist HEAD. The wrapper
now relies on withDurableStudioGit to commit the transaction before returning.
The browser integration replay stages and commits through approved MCP
operations, immediately reloads, exports the repository and verifies HEAD,
file contents and git fsck using native Git. This is a local reproduction.
