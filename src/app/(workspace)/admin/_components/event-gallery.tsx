import { EventArt } from "@/components/ui/event-art";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { PageHeader, EmptyState } from "@/components/ui";

export async function EventGallery({
  title,
  path,
  params,
}: {
  title: string;
  path: string;
  params: Record<string, string>;
}) {
  const setup = path === "/admin/setup";
  const rows = (
    await db.execute<{
      id: string;
      name: string;
      location: string;
      date: string;
      poster: string | null;
      status: string;
      teams: number;
      athletes: number;
    }>(sql`
    select e.id,e.poster_key as poster,e.name,e.location,e.event_date_label as date,
    case when tournament.is_locked(e) then 'Selesai' when e.registration_open then 'Pendaftaran Dibuka' else 'Ditutup' end as status,
    count(distinct c.id) teams,count(a.id) athletes from events e
    left join contingents c on c.event_id=e.id left join athletes a on a.contingent_id=c.id
    where concat_ws(' ',e.name,e.location) ilike ${"%" + (params.q ?? "") + "%"}
    group by e.id order by e.created_at desc,e.id`)
  ).rows;
  const visible = rows.filter(
    (e) => !params.status || params.status === e.status,
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title={title}
        description={
          setup
            ? "Kelola kejuaraan, status pendaftaran, dan konfigurasi event."
            : "Pilih kejuaraan untuk mengelola template event."
        }
        actions={
          setup && (
            <Link className="primary" href="/admin/setup?event=new">
              + Tambah Event
            </Link>
          )
        }
      />
      <form className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="view" value="list" />
        {["", "Pendaftaran Dibuka", "Ditutup", "Selesai"].map((status) => (
          <button
            key={status}
            name="status"
            value={status}
            className={`rounded-full px-3 py-2 text-xs ${(params.status ?? "") === status ? "bg-[#20324a] text-white" : "bg-white text-slate-600"}`}
          >
            {status || "Semua Event"} (
            {rows.filter((e) => !status || status === e.status).length})
          </button>
        ))}
        <input
          type="search"
          className="sm:ml-auto"
          aria-label="Cari kejuaraan"
          name="q"
          defaultValue={params.q}
          placeholder="Cari nama kejuaraan atau kota…"
        />
      </form>
      <div className="grid gap-4 xl:grid-cols-2">
        {visible.map((e) => (
          <article className="panel grid grid-cols-[32%_1fr] gap-4" key={e.id}>
            <EventArt date={e.date} poster={setup ? e.poster : null} />
            <div className="flex min-h-48 min-w-0 flex-1 flex-col items-start gap-2">
              <span
                className={
                  e.status === "Pendaftaran Dibuka"
                    ? "badge badge-ok"
                    : "badge badge-neutral"
                }
              >
                {e.status}
              </span>
              <h2>{e.name}</h2>
              <p className="muted text-xs">{e.location}</p>
              <p className="muted text-xs">{e.date}</p>
              <p className="mb-3 text-xs text-blue-600">
                {e.teams} Kontingen · {e.athletes} Atlet
              </p>
              <Link
                className="primary mt-auto w-full"
                href={path + "?event=" + e.id}
              >
                {setup ? "Kelola Event" : "Kelola Template"}
              </Link>
            </div>
          </article>
        ))}
      </div>
      {!visible.length && (
        <EmptyState message="Tidak ada kejuaraan yang sesuai." />
      )}
    </div>
  );
}
