# TKD Arena (`Joonbi`) — System Architecture, 3-Role Model & Refactor Log

This document records the architecture, database guarantees, 3-role access control matrix, JSON audit logging design, UI token system, and Next.js 15 App Router patterns used in the Taekwondo Event Management Portal.

---

## 1. Three-Role Access Control Model (`ADMIN`, `PANITIA`, `KONTINGEN`)

The platform strictly enforces **3 roles** (`public.user_role` enum in PostgreSQL and [src/db/schema.ts](./src/db/schema.ts)). Legacy roles (including `SUPER_ADMIN`, `EVENT_ADMIN`, `VIEWER`, etc.) are automatically migrated by [src/db/upgrade.sql](./src/db/upgrade.sql) during `pnpm db:push`.

```
user_role = ENUM ('ADMIN', 'PANITIA', 'KONTINGEN')
```

### Role Matrix

| Capability / Module | `ADMIN` | `PANITIA` | `KONTINGEN` |
| --- | :---: | :---: | :---: |
| Event CRUD, D+1 cutoff, transfer policy, private event docs (`/admin/setup`) | Yes | No | No |
| Competition class catalog & weigh-in session schedule (`/admin/classes`, `/admin/weigh-in/schedule`) | Yes | No | No |
| Certificate & letter templates (`/admin/templates/*`) | Yes | No | No |
| User account management & activation/suspension (`/admin/users`) | Yes | No | No |
| System JSON Audit Trail (`/admin/logs`, `/admin/live?tab=history`) | Yes | No | No |
| D+1 temporary lock override (`unlock`/`relock`) & locked data amendments (with required audit reason) | Yes | No | No |
| Transfer dispute resolution & post-close transfer exceptions | Yes | No | No |
| Report & certificate print export authorization | Yes | No | No |
| Invoice & revision payment verification (`/admin/payments`) | Yes | Yes | No |
| Athlete identity/belt document verification (`/admin/athletes`) | Yes | Yes | No |
| Weigh-in desk, Excel/CSV/BOB import, random weigh-in (`/admin/weigh-in*`) | Yes | Yes | No |
| Match schedule, PDF draw import, rescheduling, score recording & result publication (`/admin/schedule`, `/admin/results`, `/admin/live`) | Yes | Yes | No |
| Contingent profile, Stage-1 unlock payment, multi-batch checkout, paid class revision (`/dashboard/*`) | No | No | Own team |
| Athlete & coach/official management (`/dashboard/athletes`, `/dashboard/officials`) | No | No | Own team (when `UNLOCKED`) |
| Athlete transfer request & incoming/outgoing team voting (`/admin/live?tab=transfer`) | Resolve all | Submit | Vote on own team |

### Defense-in-Depth Enforcement (3 Layers)
1. **Edge Middleware (`src/middleware.ts`)**: Performs optimistic JWT verification (`jose`) on `/admin/:path*` and `/dashboard/:path*` to issue immediate HTTP `307` redirects before streaming `<Suspense>` / `loading.tsx` shells.
2. **Data Access Layer (`src/lib/auth.ts`)**: `getSession()` is wrapped in `React.cache()` to deduplicate per-request PostgreSQL verification (`users.role`, `users.suspended`, `users.email`) across Layouts and Server Pages. Every Server Action calls `requireSession()` or `requireStaffSession()`.
3. **PostgreSQL Transactional Triggers (`src/db/tournament.sql`)**: Every mutation runs inside `change(user, form, tx => ...)` ([src/lib/tournament.ts](./src/lib/tournament.ts)), which sets transaction-local `tkd.actor` and `tkd.reason` (`set_config(..., true)`). The `tournament.protect()` trigger enforces D+1 event locking (`tournament.is_locked(e)`) and requires `role = 'ADMIN'` + non-empty `tkd.reason` for any locked amendment or `unlocked_until` override.

---

## 2. JSON Audit Logging (`tournament.history`)

Every `INSERT`, `UPDATE`, and `DELETE` across core tables (`events`, `contingents`, `users`, `athletes`, `competition_classes`, `competition_entries`, `competition_entry_athletes`, `weigh_in_logs`, `matches`, `revision_requests`, `invoices`, `tournament.officials`, `tournament.transfers`, `tournament.roster`), plus `LOGIN`, `DOCUMENT ACCESS`, `PREVIEW`, `CONFIRM`, `PRINT`, and `LOCK OVERRIDE`, is recorded in `tournament.history`:

- **Sensitive Field Redaction**: `tournament.protect()` strips `password_hash`, `email`, `phone`, `bank_account_number`, `payment_proof_key`, and document keys from `before_value` / `after_value` JSONB snapshots while preserving structural state transitions.
- **Admin JSON Log Explorer (`/admin/logs`)**:
  - Category filters (`Autentikasi & Akun`, `Event & Kelas`, `Kontingen & Pembayaran`, `Atlet & Mutasi`, `Timbang & Partai`, `Override & Dokumen`).
  - Full-text search across `#seq`, action, user name, actor UUID, audit reason, and serialized `before_value` / `after_value` JSON.
  - Changed-field diff badges highlighting modified JSON keys.
  - Inline `<details>` expandable JSON payloads (`{ sebelum, sesudah }`) plus a one-click **Buka Semua JSON** (`?expand=1`) toggle.
  - Also accessible inline on the Admin Overview (`/admin`) and Live Operations History tab (`/admin/live?tab=history`).

---

## 3. Next.js 15 App Router Architecture & Refactors

- **Route Groups**:
  - `src/app/(public)`: Landing page (`/`), live arena queue (`/jadwal`), and navigation with visible `Masuk` + `Buat Akun` actions.
  - `src/app/(auth)`: Split-screen login (`/login`) and contingent registration (`/register`).
  - `src/app/(workspace)`: Shared workspace shell (`Organizer` sidebar & topbar) serving `/admin/*` (`ADMIN`, `PANITIA`) and `/dashboard/*` (`KONTINGEN`).
- **Request Deduplication (`React.cache`)**:
  - `getSession()` in [src/lib/auth.ts](./src/lib/auth.ts) and `championships()` in [src/lib/championships.ts](./src/lib/championships.ts) use `cache()` from `"react"` so nested layouts and pages share one database query per request.
- **Parallel Server Data Fetching (`Promise.all`)**:
  - Eliminated sequential `await db...` waterfalls in `/admin` (`stats`, `upcoming`, `recentLogs`), `/admin/logs` (`logs`, `total`), `/admin/users` (`allUsers`, `roleCounts`), `/dashboard` (`event`, `contingentInvoice`, `athleteList`, `entryList`, `officialCount`), `/dashboard/entries` (`event`, `athletes`, `classes`, `entries`), and `/dashboard/invoices` (`event`, `invoices`).
  - Fixed a multi-athlete entry join duplication issue in `/dashboard/entries` by replacing `leftJoin(weighInLogs)` with a scalar `max(w.scheduled)` subquery.
- **App Router Error, Not-Found & Zero-CLS Skeleton Boundaries**:
  - Custom 404 boundary in [src/app/not-found.tsx](./src/app/not-found.tsx).
  - Error boundaries in [src/app/(workspace)/admin/error.tsx](./src/app/(workspace)/admin/error.tsx) and [src/app/(workspace)/dashboard/error.tsx](./src/app/(workspace)/dashboard/error.tsx).
  - Dimension-matched loading skeletons in [src/app/(workspace)/admin/loading.tsx](./src/app/(workspace)/admin/loading.tsx) and [src/app/(workspace)/dashboard/loading.tsx](./src/app/(workspace)/dashboard/loading.tsx) to prevent Cumulative Layout Shift (CLS).

---

## 4. Design System & Figma Component Alignment

- **Strict Tokens** ([src/app/globals.css](./src/app/globals.css)):
  - 5 core color tokens (`--color-canvas`, `--color-surface`, `--color-ink`, `--color-accent`, `--color-border`) with dark-mode overrides in `.organizer.night`.
  - 4-step typography scale (`--text-xs` 12px, `--text-sm` 14px, `--text-lg` 18px, `--text-xl` 24px) with `tabular-nums` on all metrics, tables, prices, weights, and timers.
  - 4px spacing scale (`4px` to `32px`), flat 1px borders, zero gradients, and zero card drop shadows.
- **Figma Components (`node-id=102:7218`)**:
  - **Sidebar (`105:13855`)**: Solid `#20324a` rail (`238px` expanded, `60px` collapsed) with `#d1dbe8` profile badge & event selector, `#395c8b` Logout button, and `#d1dbe8` hover flyout submenus when collapsed.
  - **Sortable Data Table (`119:11845` & `169:916`)**: Unified via [src/components/ui/record-table.tsx](./src/components/ui/record-table.tsx) across all 28+ tables with dual-caret sort buttons (`asc` → `desc` → `none`, natural numeric/Rupiah/weight/locale sorting) on desktop and stacked key-value row cards on mobile (`390px`).
  - **Responsive Chrome (`169:694`)**: Responsive Appbar (`56px` mobile / `62px` tablet & desktop), compact 4-step progress wizard (`Steps / Responsive`), stacked mobile form/modal footers, and 2-row mobile pagination.

---

## 5. Database Migration, Seeding & Verification Commands

```bash
# 1. Upgrade enums/columns, push Drizzle schema, and install tournament SQL triggers
pnpm db:push

# 2. Seed 3-role accounts + realistic demo contingents, athletes, entries, weigh-ins, matches & JSON logs (idempotent)
pnpm db:seed

# 3. Full local reset (local tkd_event only — truncates and reseeds in one transaction)
pnpm db:reset

# 4. Typecheck, unit + PostgreSQL trigger tests, and production build
pnpm typecheck
TEST_DATABASE_URL="$DATABASE_URL_FOR_EMPTY_TEST_DB" pnpm test
pnpm build
```
