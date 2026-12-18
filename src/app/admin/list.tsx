import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
export type Params = { searchParams: Promise<Record<string, string>> };
export async function listing({ searchParams }: Params) {
  const p = await searchParams;
  const [event] = (
    await db.execute<{ id: string; name: string; locked: boolean }>(
      sql`select id,name,coalesce(now()>=tournament.deadline(events),false) locked from events order by (id::text=${p.event ?? ""}) desc,created_at desc,id limit 1`,
    )
  ).rows;
  const page = Math.max(1, Math.min(Number.parseInt(p.page) || 1, 100000)),
    q = p.q?.trim() ?? "",
    status = p.status ?? "",
    id = event?.id ?? "00000000-0000-0000-0000-000000000000";
  const url = (n: number) =>
    "?" +
    new URLSearchParams({
      event: id,
      q,
      status,
      page: String(n),
      view: p.view ?? "",
    });
  function filters(options: string[] = [], view = "") {
    return (
      <>
        <form className="tools">
          <input name="event" type="hidden" value={id} />
          {view && <input name="view" type="hidden" value={view} />}
          <label>
            Cari
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Nama atau kode"
            />
          </label>
          {options.length > 0 && (
            <label>
              Status
              <select name="status" defaultValue={status}>
                <option value="">Semua</option>
                {options.map((v) => (
                  <option key={v} value={v}>
                    {v.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit">Terapkan</button>
          {(q || status) && (
            <Link href={"?event=" + id + "&view=" + view}>
              Hapus filter · {[q, status].filter(Boolean).join(" / ")}
            </Link>
          )}
        </form>
      </>
    );
  }
  function pager(length: number) {
    return (
      <div className="tools">
        {page > 1 && <Link href={url(page - 1)}>Sebelumnya</Link>}
        <span>Halaman {page}</span>
        {length > 20 && <Link href={url(page + 1)}>Berikutnya</Link>}
      </div>
    );
  }
  return {
    event,
    id,
    q,
    like: "%" + q + "%",
    status,
    filters,
    pager,
    offset: (page - 1) * 20,
    view: p.view,
  };
}
