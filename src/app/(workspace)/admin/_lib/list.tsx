import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type Params = { searchParams: Promise<Record<string, string>> };

const STATUS_META: Record<string, { label: string; tone: "ok" | "warn" | "danger" | "neutral" | "accent" }> = {
  UNLOCKED: { label: "Aktif (Unlocked)", tone: "ok" },
  LOCKED: { label: "Terkunci", tone: "danger" },
  PENDING_VERIFICATION: { label: "Menunggu Verifikasi", tone: "warn" },
  VERIFIED: { label: "Berkas Valid", tone: "ok" },
  PENDING: { label: "Menunggu Tinjauan", tone: "warn" },
  INCOMPLETE: { label: "Belum Lengkap", tone: "neutral" },
  REJECTED: { label: "Ditolak", tone: "danger" },
  APPROVED: { label: "Disetujui", tone: "ok" },
  WAITING_CONFIRMATION: { label: "Menunggu Konfirmasi", tone: "warn" },
  UNPAID: { label: "Belum Dibayar", tone: "neutral" },
  AWAITING_PAYMENT: { label: "Menunggu Pembayaran", tone: "warn" },
  PAID_LOCKED: { label: "Lunas & Terkunci", tone: "ok" },
  DRAFT: { label: "Draf", tone: "neutral" },
  NOT_CHECKED: { label: "Belum Ditimbang", tone: "warn" },
  PASSED: { label: "Lolos (Pass)", tone: "ok" },
  OVERWEIGHT: { label: "Overweight", tone: "danger" },
  UNDERWEIGHT: { label: "Underweight", tone: "danger" },
  MOVED_CLASS: { label: "Pindah Kelas", tone: "accent" },
  DISQUALIFIED: { label: "Diskualifikasi", tone: "danger" },
  DISPUTED: { label: "Sengketa (Menunggu Admin)", tone: "danger" },
  AKTIF: { label: "Aktif", tone: "ok" },
  NONAKTIF: { label: "Nonaktif", tone: "neutral" },
  Terbit: { label: "Terbit", tone: "ok" },
  Draf: { label: "Draf", tone: "neutral" },
  ADMIN: { label: "Admin", tone: "accent" },
  PANITIA: { label: "Panitia", tone: "ok" },
  KONTINGEN: { label: "Kontingen", tone: "neutral" },
};

export function statusLabel(value: string) {
  return STATUS_META[value]?.label ?? value.replaceAll("_", " ");
}

export function StatusBadge({ value }: { value: string }) {
  const meta = STATUS_META[value];
  const tone = meta?.tone ?? "neutral";
  return (
    <span className={`badge badge-${tone}`}>
      {meta?.label ?? value.replaceAll("_", " ")}
    </span>
  );
}

export async function listing({ searchParams }: Params) {
  const p = await searchParams;
  const [event] = (
    await db.execute<{
      id: string;
      name: string;
      slug: string;
      zone: string;
      locked: boolean;
      deadline: string | null;
    }>(
      sql`select id,name,slug,zone,tournament.is_locked(events) locked,
      to_char(tournament.deadline(events) at time zone zone,'DD Mon YYYY · HH24:MI') deadline
      from events order by (id::text=${p.event ?? ""}) desc,created_at desc,id limit 1`,
    )
  ).rows;
  const page = Math.max(1, Math.min(Number.parseInt(p.page) || 1, 100000)),
    q = p.q?.trim() ?? "",
    status = p.status ?? "",
    id = event?.id ?? "00000000-0000-0000-0000-000000000000";

  const makeUrl = (overrides: Record<string, string>) => {
    const next = new URLSearchParams();
    next.set("event", id);
    const nextQ = overrides.q !== undefined ? overrides.q : q;
    const nextStatus = overrides.status !== undefined ? overrides.status : status;
    const nextView = overrides.view !== undefined ? overrides.view : (p.view ?? "");
    const nextPage = overrides.page !== undefined ? overrides.page : String(page);
    if (nextQ) next.set("q", nextQ);
    if (nextStatus) next.set("status", nextStatus);
    if (nextView) next.set("view", nextView);
    if (nextPage && nextPage !== "1") next.set("page", nextPage);
    return "?" + next.toString();
  };

  function filters(options: string[] = [], view = "", placeholder = "Nama, kode, atau tim…") {
    return (
      <div className="filter-shell">
        <form className="tools">
          <input name="event" type="hidden" value={id} />
          {view && <input name="view" type="hidden" value={view} />}
          <label>
            Pencarian
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder={placeholder}
            />
          </label>
          {options.length > 0 && (
            <label>
              Status
              <select name="status" defaultValue={status}>
                <option value="">Semua status</option>
                {options.map((v) => (
                  <option key={v} value={v}>
                    {statusLabel(v)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="primary">
            Terapkan
          </button>
          {(q || status) && (
            <Link
              className="btn-secondary"
              href={makeUrl({ q: "", status: "", view, page: "1" })}
            >
              Reset
            </Link>
          )}
        </form>
        {(q || status) && (
          <div className="applied-filters" aria-label="Filter aktif">
            <span>Filter aktif:</span>
            {q && (
              <Link
                className="filter-chip"
                href={makeUrl({ q: "", view, page: "1" })}
                title="Hapus kata kunci pencarian"
              >
                Kata kunci: &ldquo;{q}&rdquo; ×
              </Link>
            )}
            {status && (
              <Link
                className="filter-chip"
                href={makeUrl({ status: "", view, page: "1" })}
                title="Hapus filter status"
              >
                Status: {statusLabel(status)} ×
              </Link>
            )}
          </div>
        )}
      </div>
    );
  }

  function pager(length: number) {
    const shown = Math.min(length, 20);
    const start = shown === 0 ? 0 : (page - 1) * 20 + 1;
    const end = (page - 1) * 20 + shown;
    const hasPrev = page > 1;
    const hasNext = length > 20;
    if (page === 1 && length <= 20) {
      return shown > 0 ? (
        <div className="pager-bar">
          <span className="pager-meta">
            Item per page: 20 · Menampilkan {start}–{end}
          </span>
        </div>
      ) : null;
    }
    return (
      <nav className="pager-bar" aria-label="Navigasi halaman">
        <span className="pager-meta">
          {shown > 0
            ? `Item per page: 20 · Menampilkan ${start}–${end} · Hal. ${page}`
            : `Halaman ${page}`}
        </span>
        <div className="pager-controls">
          {hasPrev ? (
            <Link
              className="pager-btn"
              aria-label="Halaman sebelumnya"
              href={makeUrl({ page: String(page - 1) })}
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
              href={makeUrl({ page: String(page - 1) })}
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
              href={makeUrl({ page: String(page + 1) })}
            >
              {page + 1}
            </Link>
          )}
          {hasNext ? (
            <Link
              className="pager-btn"
              aria-label="Halaman berikutnya"
              href={makeUrl({ page: String(page + 1) })}
            >
              ›
            </Link>
          ) : (
            <span className="pager-btn pager-disabled" aria-disabled="true">
              ›
            </span>
          )}
        </div>
      </nav>
    );
  }

  return {
    event,
    id,
    q,
    like: "%" + q + "%",
    status,
    page,
    filters,
    pager,
    offset: (page - 1) * 20,
    view: p.view,
  };
}
