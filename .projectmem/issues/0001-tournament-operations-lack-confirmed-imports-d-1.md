# #0001 Tournament operations lack confirmed imports, D+1 locks and event-safe athlete transfers.

- 2026-12-18T12:15:00Z `issue`: Tournament operations lack confirmed imports, D+1 locks and event-safe athlete transfers.
- 2026-12-18T12:33:54Z `attempt`: Implemented event controls, approved transfers, previewed imports and publication. Five test groups and standalone CSV confirmation passed. (worked)
- 2026-12-18T12:33:57Z `fix`: PostgreSQL rejected locked edits, logged SU amendments and preserved represented teams. Tested two-team approval, preview, match publication and weigh-in correction against an isolated database.
