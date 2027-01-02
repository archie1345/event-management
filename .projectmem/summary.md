# projectmem - event-management

_Last updated: 2027-01-01_

## Project purpose
Sistem pendaftaran kontingen, verifikasi berkas atlet, pencarian kelas instan (*Smart Search* Kyorugi / Poomsae Recognized / Poomsae Freestyle), *multi-batch checkout*, *paywall* revisi data, dan jadwal timbang badan otomatis.

## Recent issues
- [DONE] #0011 Playwright API request returned 401 for an uploaded event document after successful authenticated setup. [src/app/api/files/[...key]/route.ts] -> All three document links returned 200 to authenticated Chromium and 401 to anonymous fetch. No application change required. (fixed)
- [DONE] #0010 In Chromium, Simpan Draf advances to classes because the submitted draft intent is missing. [src/app/(workspace)/admin/setup/page.tsx] -> Isolated production browser test saved a Markdown description as a draft, stayed on the description screen and restored the formatted text after reload. (fixed)
  - Partial attempt: Bound explicit boolean draft mode to the server action on the form and draft submitter.
- [DONE] #0009 Event setup redirect references savedId without binding the transaction result. [src/actions/setup-actions.ts:32] -> pnpm typecheck passes with savedId bound to the event transaction result. (fixed)
  - Partial attempt: Assigned the result of change() to savedId before redirecting to documents.
- [DONE] #0008 User table renders empty unit and phone for linked teams. Drizzle removes the outer qualifier on single-table selected SQL. [src/app/(workspace)/admin/users/page.tsx] -> Joined accounts to their team by owner. Production Chromium asserted that both linked team rows display a unit and phone. (fixed)
  - Partial attempt: Replaced correlated account lookups with a left join on the unique team owner and qualified search columns. Browser verification pending.
- [DONE] #0007 Isolated schema copy fails SU temporary unlock/relock test at tests/tournament.test.ts:580. -> All 11 tests passed using a fresh schema clone after updating the stale tournament.protect function. (fixed)
- [DONE] #0006 Next typegen left stale .next/types/app/admin imports after moving admin routes into (workspace). -> Moved stale generated types outside the repository. Next compiled all 27 pages and pnpm typecheck passed. (fixed)
  - Partial attempt: Moved stale generated admin types outside .next pending fresh production build.
- [DONE] #0005 390px class filter overflows because column flex layout retains a 160px basis and wraps into new columns. [src/app/admin/organizer.css] -> Chromium at 390px found no overflowing controls on classes, accounts, schedules, settings or galleries. Add class dialog opens. (fixed)
  - Partial attempt: Removed conflicting mobile column rule and set search to full-width wrapped row. Moved global search behind a mobile toggle.
- [DONE] #0004 Signed-in /admin fails during event lookup in AdminLayout with PostgreSQL errorMissingRTE. [src/app/admin/layout.tsx:19] -> Applied missing events columns. Chromium signed in, rendered /admin and /admin/users with HTTP 200 and expected headings. (fixed)
  - Partial attempt: Applied src/db/tournament.sql lines 8–10 transactionally to local tkd_event for unlocked_until and transfer_policy.
- [DONE] #0003 Weigh-in previews accept missing readings, corrections lack concurrency checks, and result reports resolve current names. -> All 8 test groups and production build passed. Chromium verified missing-weight correction, confirmed CSV provenance, manual correction audit and staff access boundaries. (fixed)
- [DONE] #0002 Next standalone omits PDF worker and optional canvas package needed for PDF.js text extraction. -> Next standalone PDF upload preview succeeded and rejected a duplicate final. (fixed)
  - Partial attempt: Added explicit PDF runtime tracing. Incremental Next build failed while collecting /_not-found.
- ...and 2 older fixed issues not shown (`pjm search`, or `get_issue(issue_id)` via MCP)

## Decisions
- Use D+1 at event-local midnight by default, transaction-scoped SU overrides with reasons, two team approvals or SU resolution, and separate event representation.
- Use ADMIN for event setup, PANITIA for verification and operations, SUPER_ADMIN for accounts and locked changes, KONTINGEN for teams. Pause former viewers until reviewed.
- Age categories are selected by class without birth-year bounds. Keep date of birth for identity and document verification only.
- Event transfer requests retain their approval policy at submission. Both teams approve by default or SU alone when configured. Late changes require explicit SU exceptions and cannot move scored athletes.
- Use the Figma prototypes canvas for responsive public, staff and team screens. Preserve existing routes and use scheduled matches for arena queues because live start times are not tracked.
- Organize src/app with (public), (auth), (workspace) route groups. Colocate feature modules in private folders and keep reusable UI in src/components/ui.
- Keep event setup documents private to event admins and super admins. Use existing MinIO storage and event locks, with 3 MB per file to fit the 10 MB server action limit. Store description as plain text with Markdown formatting.
- Retain the navy Figma layout, using shared event artwork and metric icons. Keep private uploaded posters limited to authorized staff galleries.

## Notes
- feat: scaffold taekwondo event management portal (fase 1 + docker)
- pnpm db:reset transactionally clears local tkd_event application tables and seeds four roles with an unlocked demo team. pnpm db:seed preserves existing accounts. Verified all four browser logins.
- Merge: Merge pull request #1 from archie1345/figma/beluga-pencil-7bf6

## Key files
- `.env.example`
- `.gitignore`
- `Dockerfile`
- `README.md`
- `docker-compose.yml`
- `drizzle.config.ts`
- `next.config.ts`
- `package.json`
- `pnpm-lock.yaml`
- `pnpm-workspace.yaml`
- `postcss.config.mjs`
- `src/actions/admin-actions.ts`
- `src/actions/auth-actions.ts`
- `src/actions/contingent-actions.ts`
- `src/app/admin/athletes/page.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/page.tsx`
- `src/app/admin/payments/page.tsx`
- `src/app/admin/weigh-in/page.tsx`
- `src/app/api/files/[...key]/route.ts`

## Open questions
- None logged yet.
