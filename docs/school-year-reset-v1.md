# School year reset v1

The production state is unchanged while v9/schoolYear is absent or OPEN with legacy=true. Once closed, all bank permissions are gated. Next year requires year + unique epoch + recent auth_time. Deploy bank-auth-appscript/Code.gs to the existing authentication web app, not the finance web app. Bank management code is supplied separately (not committed: private bank source). Do not reset during current year. Never delete catalog/question sets. Rules and auth bridge require explicit production deployment. No automatic backup or archival feature.

## 2027 avatar pricing requirement (teacher decision, implementation pending)

- 2026: keep all existing prices, free grants and ownership unchanged.
- From the 2027 school-year rollover onward: a01 (우주 탐험가) is the only free starter avatar; a02–a20 cost 100 each; a21–a38 retain 200 each. Future years reuse this policy unless explicitly changed. Existing car/background policy is unchanged.
- During CLOSED rollover only, reconcile the exact 19 existing avatar catalog records from 0 to 100, after old ownership and requests are cleared and before fresh student grants. Normal shopPublishCatalog remains append-only and must not change existing prices. Migration must be resumable and reject unexpected price/category/name mismatches.
- Update the official catalog, generated browser data, settlement baseline, free-grant and purchase validation, Firebase room avatar checks and guest selection so paid avatars cannot bypass ownership; a01 remains available to guests. Do not publish a changed-price catalog to main while the 2026 purchase worker still requires old prices.
- Acceptance tests: 2026 users unchanged; closed phase no purchases; new student receives exactly a01; a02 and a20 each debit 100 exactly once, a21 debits 200; unpaid a02 denied in bank and guest room; b00 and legacy free cars remain available; repeat rollover price migration is a no-op; subsequent normal publisher accepts the new approved baseline.
- RELEASE BLOCKER: do not deploy or execute school-year reset until this pricing/grant migration has been implemented and tested together with the private bank management code. This entry documents a requirement, not completed functionality.
