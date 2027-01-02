import Link from "next/link";
import { sql } from "drizzle-orm";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { RecordTable } from "@/components/ui/record-table";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../_lib/list";

type AuditLogRow = {
  seq: string;
  changed: string;
  action: string;
  name: string | null;
  role: "ADMIN" | "PANITIA" | "KONTINGEN" | null;
  actor: string | null;
  impersonator_name: string | null;
  impersonator: string | null;
  reason: string | null;
  event_id: string | null;
  before_value: Record<string, unknown> | null;
  after_value: Record<string, unknown> | null;
};

const CATEGORIES = [
  ["", "Semua Log"],
  ["auth", "Autentikasi & Akun"],
  ["event", "Event & Kelas"],
  ["finance", "Kontingen & Pembayaran"],
  ["athlete", "Atlet & Mutasi"],
  ["match", "Timbang & Partai"],
  ["override", "Override & Dokumen"],
] as const;

function categoryFilterSql(category: string) {
  switch (category) {
    case "auth":
      return sql`and (h.action in ('LOGIN','PASSWORD RESET') or h.action like 'IMPERSONATION %' or h.action like 'users %')`;
    case "event":
      return sql`and (h.action like 'events %' or h.action like 'competition_classes %')`;
    case "finance":
      return sql`and (h.action like 'contingents %' or h.action like 'invoices %' or h.action like 'competition_entries %' or h.action like 'revision_requests %')`;
    case "athlete":
      return sql`and (h.action like 'athletes %' or h.action like '%transfers %' or h.action like '%roster %' or h.action like '%officials %')`;
    case "match":
      return sql`and (h.action like 'matches %' or h.action like 'weigh_in_logs %' or h.action in ('PREVIEW', 'CONFIRM') or h.action like 'PRINT %')`;
    case "override":
      return sql`and (h.action like 'LOCK OVERRIDE%' or h.action = 'DOCUMENT ACCESS' or coalesce(h.reason, '') <> '')`;
    default:
      return sql``;
  }
}

function getChangedKeys(
  beforeVal: Record<string, unknown> | null,
  afterVal: Record<string, unknown> | null,
): string[] {
  if (!beforeVal || !afterVal || typeof beforeVal !== "object" || typeof afterVal !== "object") {
    return [];
  }
  const keys = new Set([...Object.keys(beforeVal), ...Object.keys(afterVal)]);
  const diff: string[] = [];
  for (const key of keys) {
    if (JSON.stringify(beforeVal[key]) !== JSON.stringify(afterVal[key])) {
      diff.push(key);
    }
  }
  return diff;
}

export default async function AdminAuditLogsPage(props: Params) {
  await requireStaffSession(["ADMIN"]);
  const rawParams = await props.searchParams;
  const expandAll = rawParams.expand === "1";
  const scopeAll = rawParams.scope === "all";
  const { event, id, q, like, status: category, offset, page } =
    await listing(props);

  const zone = event?.zone ?? "Asia/Jakarta";
  const catSql = categoryFilterSql(category);

  const [logsResult, countResult] = await Promise.all([
    db.execute<AuditLogRow>(sql`
      select
        h.seq::text,
        to_char(h.changed at time zone ${zone}, 'YYYY-MM-DD HH24:MI:SS') as changed,
        h.action,
        u.name,
        u.role,
        h.actor::text,
        h.impersonator::text,
        impersonator.name as impersonator_name,
        h.reason,
        h.event_id::text,
        h.before_value,
        h.after_value
      from tournament.history h
      left join users u on u.id = h.actor
      left join users impersonator on impersonator.id = h.impersonator
      where (${scopeAll} or h.event_id = ${id} or h.event_id is null)
        and concat_ws(' ', h.seq::text, h.action, h.reason, u.name, h.actor::text, impersonator.name, h.impersonator::text, h.before_value::text, h.after_value::text) ilike ${like}
        ${catSql}
      order by h.seq desc
      limit 21 offset ${offset}
    `),
    db.execute<{ total: number }>(sql`
      select count(*)::int as total
      from tournament.history h
      left join users u on u.id = h.actor
      left join users impersonator on impersonator.id = h.impersonator
      where (${scopeAll} or h.event_id = ${id} or h.event_id is null)
        and concat_ws(' ', h.seq::text, h.action, h.reason, u.name, h.actor::text, impersonator.name, h.impersonator::text, h.before_value::text, h.after_value::text) ilike ${like}
        ${catSql}
    `),
  ]);

  const logs = logsResult.rows;
  const totalLogs = countResult.rows[0]?.total ?? 0;

  const buildHref = (overrides: Record<string, string>) => {
    const next = new URLSearchParams();
    next.set("event", id);
    const nextQ = overrides.q !== undefined ? overrides.q : q;
    const nextCat = overrides.status !== undefined ? overrides.status : category;
    const nextPage = overrides.page !== undefined ? overrides.page : String(page);
    const nextExpand =
      overrides.expand !== undefined ? overrides.expand : expandAll ? "1" : "";
    const nextScope =
      overrides.scope !== undefined ? overrides.scope : scopeAll ? "all" : "";
    if (nextQ) next.set("q", nextQ);
    if (nextCat) next.set("status", nextCat);
    if (nextExpand) next.set("expand", nextExpand);
    if (nextScope) next.set("scope", nextScope);
    if (nextPage && nextPage !== "1") next.set("page", nextPage);
    return `/admin/logs?${next}`;
  };

  const shown = Math.min(logs.length, 20);
  const start = shown === 0 ? 0 : (page - 1) * 20 + 1;
  const end = (page - 1) * 20 + shown;
  const hasPrev = page > 1;
  const hasNext = logs.length > 20;

  return (
    <div className="space-y-5">
      <PageHeader
        overline={`AUDIT & LOG SISTEM · ${event?.name ?? "GLOBAL"}`}
        title="Riwayat Audit & Log JSON"
        description={`Jejak perubahan basis data PostgreSQL (trigger audit), login, akses dokumen, dan override Admin (${totalLogs} entri).`}
        actions={
          <>
            <Link
              href={buildHref({ scope: scopeAll ? "" : "all", page: "1" })}
              className="btn-secondary"
            >
              {scopeAll ? "Hanya Event Aktif" : "Semua Event"}
            </Link>
            <Link
              href={buildHref({ expand: expandAll ? "" : "1" })}
              className="primary"
            >
              {expandAll ? "Tutup Semua JSON" : "Buka Semua JSON"}
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap gap-2" aria-label="Filter kategori log">
        {CATEGORIES.map(([key, label]) => {
          const active = category === key;
          return (
            <Link
              key={key || "all"}
              href={buildHref({ status: key, page: "1" })}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-canvas)]"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      <Card>
        <form action="/admin/logs" className="tools mb-4">
          <input type="hidden" name="event" value={id} />
          {category && <input type="hidden" name="status" value={category} />}
          {expandAll && <input type="hidden" name="expand" value="1" />}
          {scopeAll && <input type="hidden" name="scope" value="all" />}
          <label>
            <input
              type="search"
              name="q"
              aria-label="Cari di log audit atau payload JSON"
              defaultValue={q}
              placeholder="Cari aksi, pengguna, alasan, atau isi JSON…"
            />
          </label>
          <button type="submit" className="primary">
            Cari Log
          </button>
          {(q || category) && (
            <Link
              className="btn-secondary"
              href={buildHref({ q: "", status: "", page: "1" })}
            >
              Reset
            </Link>
          )}
        </form>

        {logs.length === 0 ? (
          <EmptyState message="Tidak ada catatan audit JSON yang sesuai dengan filter." />
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>#Seq</th>
                  <th>Waktu ({zone})</th>
                  <th>Aksi</th>
                  <th>Aktor & Peran</th>
                  <th>Alasan & Payload JSON</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 20).map((log) => {
                  const hasPayload =
                    log.before_value !== null || log.after_value !== null;
                  const changedKeys = getChangedKeys(
                    log.before_value,
                    log.after_value,
                  );
                  return (
                    <tr key={log.seq}>
                      <td className="font-mono text-xs font-semibold tabular-nums">
                        #{log.seq}
                      </td>
                      <td className="text-xs whitespace-nowrap tabular-nums">
                        {log.changed}
                      </td>
                      <td>
                        <Badge
                          variant={
                            log.action.includes("DELETE") ||
                            log.action.includes("OVERRIDE")
                              ? "danger"
                              : log.action.includes("INSERT") ||
                                  log.action === "CONFIRM"
                                ? "success"
                                : log.action.includes("UPDATE")
                                  ? "warning"
                                  : "navy"
                          }
                        >
                          {log.action}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-xs">
                            {log.name ?? "Sistem / Trigger"}
                          </strong>
                          {log.role && (
                            <Badge
                              variant={
                                log.role === "ADMIN"
                                  ? "navy"
                                  : log.role === "PANITIA"
                                    ? "success"
                                    : "warning"
                              }
                            >
                              {log.role}
                            </Badge>
                          )}
                        </div>
                        {log.impersonator && <p className="text-xs font-semibold">Disamarkan oleh {log.impersonator_name ?? log.impersonator}</p>}
                        {log.actor && (
                          <small className="block font-mono text-xs muted truncate max-w-[180px]">
                            {log.actor}
                          </small>
                        )}
                      </td>
                      <td className="min-w-[280px] max-w-[560px]">
                        {log.reason && (
                          <p className="text-xs font-medium mb-1.5">
                            Alasan: <span className="muted">{log.reason}</span>
                          </p>
                        )}
                        {changedKeys.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 mb-1.5">
                            <span className="text-xs muted">Field berubah:</span>
                            {changedKeys.map((k) => (
                              <code
                                key={k}
                                className="rounded bg-[var(--color-canvas)] border border-[var(--color-border)] px-1.5 py-0.5 text-xs font-mono"
                              >
                                {k}
                              </code>
                            ))}
                          </div>
                        )}
                        {hasPayload ? (
                          <details open={expandAll} className="group">
                            <summary className="cursor-pointer select-none text-xs font-semibold text-[var(--color-accent)] hover:underline">
                              JSON Payload (sebelum & sesudah)
                            </summary>
                            <pre className="mt-2 max-h-72 overflow-auto rounded-md border border-[var(--color-border)] bg-[var(--color-canvas)] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">
                              {JSON.stringify(
                                {
                                  sebelum: log.before_value,
                                  sesudah: log.after_value,
                                },
                                null,
                                2,
                              )}
                            </pre>
                          </details>
                        ) : (
                          <span className="text-xs muted">
                            Tanpa perubahan baris JSON
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </RecordTable>
          </div>
        )}

        {shown > 0 && (
          <nav className="pager-bar" aria-label="Navigasi halaman log audit">
            <span className="pager-meta">
              Item per page: 20 · Menampilkan {start}–{end} dari {totalLogs} log
            </span>
            {(hasPrev || hasNext) && (
              <div className="pager-controls">
                {hasPrev ? (
                  <Link
                    className="pager-btn"
                    aria-label="Halaman sebelumnya"
                    href={buildHref({ page: String(page - 1) })}
                  >
                    ‹
                  </Link>
                ) : (
                  <span className="pager-btn pager-disabled" aria-disabled="true">
                    ‹
                  </span>
                )}
                {hasPrev && (
                  <Link
                    className="pager-btn"
                    href={buildHref({ page: String(page - 1) })}
                  >
                    {page - 1}
                  </Link>
                )}
                <span className="pager-btn pager-active" aria-current="page">
                  {page}
                </span>
                {hasNext && (
                  <Link
                    className="pager-btn"
                    href={buildHref({ page: String(page + 1) })}
                  >
                    {page + 1}
                  </Link>
                )}
                {hasNext ? (
                  <Link
                    className="pager-btn"
                    aria-label="Halaman berikutnya"
                    href={buildHref({ page: String(page + 1) })}
                  >
                    ›
                  </Link>
                ) : (
                  <span className="pager-btn pager-disabled" aria-disabled="true">
                    ›
                  </span>
                )}
              </div>
            )}
          </nav>
        )}
      </Card>
    </div>
  );
}
