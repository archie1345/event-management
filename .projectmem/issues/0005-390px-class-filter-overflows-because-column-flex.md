# #0005 390px class filter overflows because column flex layout retains a 160px basis and wraps into new columns.

- 2027-01-01T16:11:18Z `issue`: 390px class filter overflows because column flex layout retains a 160px basis and wraps into new columns. [src/app/admin/organizer.css]
- 2027-01-01T16:11:42Z `attempt`: Removed conflicting mobile column rule and set search to full-width wrapped row. Moved global search behind a mobile toggle. (partial)
- 2027-01-01T16:12:32Z `fix`: Chromium at 390px found no overflowing controls on classes, accounts, schedules, settings or galleries. Add class dialog opens.
