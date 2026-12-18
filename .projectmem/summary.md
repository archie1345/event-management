# projectmem - event-management

_Last updated: 2026-12-18_

## Project purpose
Sistem pendaftaran kontingen, verifikasi berkas atlet, pencarian kelas instan (*Smart Search* Kyorugi / Poomsae Recognized / Poomsae Freestyle), *multi-batch checkout*, *paywall* revisi data, dan jadwal timbang badan otomatis.

## Recent issues
- [DONE] #legacy_a64e Legacy issue: fix: use chainguard minio image and auto-create S3 bucket via SDK -> fix: use chainguard minio image and auto-create S3 bucket via SDK (fixed)

## Decisions
- Restrict event setup, class scheduling, and user management to SUPER_ADMIN in admin UI and server actions. [src/actions/setup-actions.ts]

## Notes
- feat: scaffold taekwondo event management portal (fase 1 + docker)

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
