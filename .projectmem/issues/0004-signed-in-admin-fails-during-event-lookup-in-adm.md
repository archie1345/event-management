# #0004 Signed-in /admin fails during event lookup in AdminLayout with PostgreSQL errorMissingRTE.

- 2027-01-01T16:05:22Z `issue`: Signed-in /admin fails during event lookup in AdminLayout with PostgreSQL errorMissingRTE. [src/app/admin/layout.tsx:19]
- 2027-01-01T16:05:52Z `attempt`: Applied src/db/tournament.sql lines 8–10 transactionally to local tkd_event for unlocked_until and transfer_policy. (partial)
- 2027-01-01T16:06:13Z `fix`: Applied missing events columns. Chromium signed in, rendered /admin and /admin/users with HTTP 200 and expected headings.
