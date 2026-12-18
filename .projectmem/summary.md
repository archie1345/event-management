# projectmem - event-management

_Last updated: 2026-12-18_

## Project purpose
Sistem pendaftaran kontingen, verifikasi berkas atlet, pencarian kelas instan (*Smart Search* Kyorugi / Poomsae Recognized / Poomsae Freestyle), *multi-batch checkout*, *paywall* revisi data, dan jadwal timbang badan otomatis.

## Recent issues
- [DONE] #0003 Weigh-in previews accept missing readings, corrections lack concurrency checks, and result reports resolve current names. -> All 8 test groups and production build passed. Chromium verified missing-weight correction, confirmed CSV provenance, manual correction audit and staff access boundaries. (fixed)
- [DONE] #0002 Next standalone omits PDF worker and optional canvas package needed for PDF.js text extraction. -> Next standalone PDF upload preview succeeded and rejected a duplicate final. (fixed)
  - Partial attempt: Added explicit PDF runtime tracing. Incremental Next build failed while collecting /_not-found.
- [DONE] #0001 Tournament operations lack confirmed imports, D+1 locks and event-safe athlete transfers. -> PostgreSQL rejected locked edits, logged SU amendments and preserved represented teams. Tested two-team approval, preview, match publication and weigh-in correction against an isolated database. (fixed)
- [DONE] #legacy_a64e Legacy issue: fix: use chainguard minio image and auto-create S3 bucket via SDK -> fix: use chainguard minio image and auto-create S3 bucket via SDK (fixed)

## Decisions
- Use D+1 at event-local midnight by default, transaction-scoped SU overrides with reasons, two team approvals or SU resolution, and separate event representation.
- Use ADMIN for event setup, PANITIA for verification and operations, SUPER_ADMIN for accounts and locked changes, KONTINGEN for teams. Pause former viewers until reviewed.
- Age categories are selected by class without birth-year bounds. Keep date of birth for identity and document verification only.
- Event transfer requests retain their approval policy at submission. Both teams approve by default or SU alone when configured. Late changes require explicit SU exceptions and cannot move scored athletes.

## Notes
- feat: scaffold taekwondo event management portal (fase 1 + docker)
- pnpm db:reset transactionally clears local tkd_event application tables and seeds four roles with an unlocked demo team. pnpm db:seed preserves existing accounts. Verified all four browser logins.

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
