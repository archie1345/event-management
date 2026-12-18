import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";

export default async function Profile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaffSession();
  const { id } = await params;
  const [a] = (
    await db.execute<Record<string, string>>(
      sql`select r.person,r.event_id,a.full_name,c.name represented,e.name event from tournament.roster r join athletes a on a.id=r.athlete_id join events e on e.id=r.event_id join contingents c on c.id=r.represented where r.athlete_id::text=${id}`,
    )
  ).rows;
  if (!a) notFound();
  const [members, history] = await Promise.all([
    db.execute<Record<string, string>>(
      sql`select m.since::text,c.name from tournament.membership m join contingents c on c.id=m.team where person=${a.person} order by m.since desc`,
    ),
    db.execute<
      Record<string, string>
    >(sql`select h.seq,h.changed::text,u.name actor,h.reason,h.action,
 h.after_value->>'status' status, f.name origin,d.name destination, t.effective::text,
 case when h.action='transfers INSERT' then 'Diajukan'
 when h.action='roster UPDATE' then 'Perubahan tim event'
 when h.after_value->>'status'='APPROVED' then 'Disetujui'
 when h.after_value->>'status'='REJECTED' then 'Ditolak'
 when h.after_value->>'status'='DISPUTED' then 'Ditolak tim · menunggu SU'
 else 'Persetujuan tim' end decision
 from tournament.history h left join users u on u.id=h.actor
 left join tournament.transfers t on t.id::text=h.after_value->>'id'
 left join contingents f on f.id::text=coalesce(h.after_value->>'origin',h.before_value->>'represented')
 left join contingents d on d.id::text=coalesce(h.after_value->>'destination',h.after_value->>'represented')
 where h.action in('transfers INSERT','transfers UPDATE','roster UPDATE') and h.after_value->>'person'=${a.person}
 order by h.seq desc`),
  ]);
  return (
    <div className="space-y-5">
      <section className="panel space-y-3">
        <Link className="accent" href={"/admin/athletes?event=" + a.event_id}>
          ‹ Atlet
        </Link>
        <h1>{a.full_name}</h1>
        <p>
          {a.event} · {a.represented}
        </p>
        <details>
          <summary>ID atlet untuk impor</summary>
          <code>{id}</code>
        </details>
        <Link
          className="primary"
          href={
            "/admin/live?tab=transfer&event=" +
            a.event_id +
            "&q=" +
            encodeURIComponent(a.full_name)
          }
        >
          Kelola mutasi
        </Link>
      </section>
      <section className="panel">
        <h2 className="text-lg font-bold">Keanggotaan tim</h2>
        {members.rows.map((m) => (
          <p key={m.since} className="pt-3">
            {m.since} · {m.name}
          </p>
        ))}
      </section>
      <section className="panel">
        <h2 className="text-lg font-bold">Riwayat mutasi</h2>
        {!history.rows.length && (
          <p className="muted mt-4">Belum ada permintaan mutasi.</p>
        )}
        {history.rows.map((h) => (
          <article className="border-t mt-4 pt-3" key={h.seq}>
            <b>
              {h.decision} · {h.origin} ke {h.destination}
            </b>
            <p>{h.reason}</p>
            <small>
              {h.actor} · {h.changed}{" "}
              {h.effective && " · Berlaku " + h.effective}
            </small>
          </article>
        ))}
      </section>
    </div>
  );
}
