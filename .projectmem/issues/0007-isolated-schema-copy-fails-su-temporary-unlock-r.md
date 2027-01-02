# #0007 Isolated schema copy fails SU temporary unlock/relock test at tests/tournament.test.ts:580.

- 2027-01-01T16:19:30Z `issue`: Isolated schema copy fails SU temporary unlock/relock test at tests/tournament.test.ts:580.
- 2027-01-01T16:19:51Z `attempt`: Installed current src/db/tournament.sql on an isolated schema clone, then ran all 11 tests successfully. (worked)
- 2027-01-01T16:20:21Z `attempt`: Updated local tournament.protect from existing SQL and reran tests against a fresh isolated copy of local schema. (worked)
- 2027-01-01T16:20:26Z `fix`: All 11 tests passed using a fresh schema clone after updating the stale tournament.protect function.
