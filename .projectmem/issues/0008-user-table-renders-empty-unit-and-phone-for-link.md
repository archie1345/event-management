# #0008 User table renders empty unit and phone for linked teams. Drizzle removes the outer qualifier on single-table selected SQL.

- 2027-01-01T16:21:02Z `issue`: User table renders empty unit and phone for linked teams. Drizzle removes the outer qualifier on single-table selected SQL. [src/app/(workspace)/admin/users/page.tsx]
- 2027-01-01T16:22:30Z `attempt`: Replaced correlated account lookups with a left join on the unique team owner and qualified search columns. Browser verification pending. (partial)
- 2027-01-01T16:23:43Z `fix`: Joined accounts to their team by owner. Production Chromium asserted that both linked team rows display a unit and phone.
