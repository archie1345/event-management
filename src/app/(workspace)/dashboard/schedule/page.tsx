import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { DataTable, EmptyState, PageHeader } from "@/components/ui";
import { ArenaRefresh } from "@/components/arena-refresh";

export default async function TeamSchedule({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { contingentId } = await requireSession();
  const { q = "" } = await searchParams;
  const matches = (
    await db.execute<Record<string, string>>(sql`
    select m.id,m.event_id,m.match_number,m.arena,m.scheduled,m.round_label,c.code,
      coalesce(pb.athletes,b.athletes) blue, coalesce(pr.athletes,r.athletes) red,
      case when m.published then 'Terbit' else 'Terjadwal' end status
    from matches m join competition_classes c on c.id=m.competition_class_id
    join contingents t on t.event_id=m.event_id and t.id=${contingentId ?? null} and t.status='UNLOCKED'
    left join tournament.sides b on b.entry=m.blue_entry_id
    left join tournament.sides r on r.entry=m.red_entry_id
    left join tournament.published_sides pb on m.published and pb.match_id=m.id and pb.entry=m.blue_entry_id
    left join tournament.published_sides pr on m.published and pr.match_id=m.id and pr.entry=m.red_entry_id
    where t.id in (coalesce(pb.represented,b.represented),coalesce(pr.represented,r.represented))
      and concat_ws(' ',m.match_number,m.arena,c.code,coalesce(pb.athletes,b.athletes),coalesce(pr.athletes,r.athletes)) ilike ${"%" + q + "%"}
    order by m.scheduled,m.arena,m.match_number`)
  ).rows;
  return (
    <div className="space-y-5">
      <ArenaRefresh />
      <PageHeader
        title="Jadwal & Urutan Pertandingan Tim"
        description="Pantau partai atlet tim Anda di setiap arena."
        actions={
          <Link
            href={
              matches[0] ? "/jadwal?event=" + matches[0].event_id : "/jadwal"
            }
            className="primary"
          >
            Urutan Arena
          </Link>
        }
      />
      <section className="panel space-y-4">
        <form className="tools">
          <label>
            <input
              name="q"
              type="search"
              defaultValue={q}
              aria-label="Cari partai"
              placeholder="Cari nomor partai, nama atlet, atau arena"
            />
          </label>
          <button type="submit">Cari</button>
        </form>
        {matches.length ? (
          <DataTable
            headers={[
              "Partai",
              "Jam & Arena",
              "Sudut Biru",
              "Kelas & Babak",
              "Sudut Merah",
              "Status",
            ]}
          >
            {matches.map((m) => (
              <tr key={m.id}>
                <td>
                  {m.arena}-{m.match_number}
                </td>
                <td>
                  {m.scheduled?.replace("T", " ")} · {m.arena}
                </td>
                <td className="text-blue-700">{m.blue || "—"}</td>
                <td>
                  {m.code} · {m.round_label}
                </td>
                <td className="text-red-700">{m.red || "—"}</td>
                <td>{m.status}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState message="Tidak ada jadwal pertandingan tim yang sesuai." />
        )}
      </section>
    </div>
  );
}
