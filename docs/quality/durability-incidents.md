# Data integrity incidents

| Incident | Severity | Observation | Reproduction and cause | Fix and regression | Release and independent retest |
| --- | --- | --- | --- | --- | --- |
| Git history after immediate refresh | P0 | Dot reported losing two acknowledged local commits after refreshing immediately. Source survived. | Chromium reproduced an uninitialized repository after a successful commit. LightningFS deferred its directory map while file transactions had already completed. See [autopsy](git-durability-autopsy.md). | Revision-checked transactional Git storage, immediate reload and native export tests. | Integrated at 3e80c63. Chromium hosted smoke passed on Vercel and GitHub Pages. Independent retest remains outstanding. |

Record the original observation separately from confirmed evidence. Include the build identity, browser, affected data, recovery limitations and retest result for each incident.
