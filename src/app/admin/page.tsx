import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";
import { listing, type Params } from "./list";

export default async function Overview(props: Params) {
  const staff = await requireStaffSession();
  const { event, id, like, q, status, view, filters, pager, offset } =
    await listing(props);
  if (!event)
    return (
      <section className="panel">
        Belum ada event.{" "}
        {staff.role !== "PANITIA" && (
          <Link className="accent" href="/admin/setup?event=new">
            Tambah event
          </Link>
        )}
      </section>
    );
  const link = (path: string) =>
    path + (path.includes("?") ? "&" : "?") + "event=" + id;
  if (view === "teams") {
    const teams = (
      await db.execute<{
        name: string;
        city: string;
        status: string;
        total: string;
      }>(
        sql`select c.name,c.city,c.status,count(r.person) total from contingents c left join tournament.roster r on r.represented=c.id where c.event_id=${id} and concat_ws(' ',c.name,c.city) ilike ${like} and (${!status} or c.status::text=${status}) group by c.id order by c.name,c.id limit 21 offset ${offset}`,
      )
    ).rows;
    return (
      <section className="panel">
        <h1>Kontingen</h1>
        {filters(["UNLOCKED", "LOCKED", "PENDING_VERIFICATION"], "teams")}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Kontingen</th>
                <th>Kota</th>
                <th>Atlet</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {teams.slice(0, 20).map((t, i) => (
                <tr key={i}>
                  <td>
                    <Link
                      href={link(
                        "/admin/athletes?q=" + encodeURIComponent(t.name),
                      )}
                    >
                      {t.name}
                    </Link>
                  </td>
                  <td>{t.city}</td>
                  <td>{t.total}</td>
                  <td>
                    <span className="status">{t.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!teams.length && <p>Belum ada kontingen yang sesuai.</p>}
        {pager(teams.length)}
      </section>
    );
  }
  if (q) {
    const found = (
      await db.execute<{
        label: string;
        term: string;
        kind: string;
        path: string;
      }>(sql`select * from (
 select a.full_name label,a.full_name term,'Atlet' kind,'/admin/athletes' path from athletes a join contingents c on c.id=a.contingent_id where c.event_id=${id}
 union all select name,name,'Kontingen','/admin?view=teams' from contingents where event_id=${id}
 union all select i.invoice_number,i.invoice_number,'Tagihan','/admin/payments' from invoices i join contingents c on c.id=i.contingent_id where c.event_id=${id}
 union all select concat('Arena ',arena,' #',match_number),match_number::text,'Pertandingan','/admin/live?tab=match' from matches where event_id=${id}
 ) results where label ilike ${like} order by kind,label limit 21 offset ${offset}`)
    ).rows;
    return (
      <section className="panel">
        <h1>Hasil pencarian</h1>
        {filters()}
        {found.slice(0, 20).map((r, i) => (
          <Link
            className="block border-b py-4 accent"
            key={i}
            href={link(r.path) + "&q=" + encodeURIComponent(r.term)}
          >
            {r.kind} · {r.label}
          </Link>
        ))}
        {!found.length && <p>Tidak ada hasil untuk “{q}”.</p>}
        {pager(found.length)}
      </section>
    );
  }
  const [stats] = (
    await db.execute<
      Record<string, string>
    >(sql`with teams as (select id from contingents where event_id=${id})
 select (select count(*) from teams) teams,
 (select count(*) from athletes where contingent_id in(select id from teams) and doc_status='PENDING') docs,
 (select count(*) from invoices where contingent_id in(select id from teams) and status='WAITING_CONFIRMATION') payments,
 (select coalesce(sum(total_amount),0) from invoices where contingent_id in(select id from teams) and status='APPROVED') revenue,
 (select count(*) from tournament.entrants a left join weigh_in_logs w on w.entry_id=a.entry and w.athlete_id=a.athlete where a.event_id=${id} and discipline='KYORUGI' and coalesce(w.result,'NOT_CHECKED')='NOT_CHECKED') weigh`)
  ).rows;
  const upcoming = (
    await db.execute<Record<string, string>>(
      sql`select arena,match_number,scheduled,round_label from matches where event_id=${id} and winner_corner is null order by scheduled,match_number limit 6`,
    )
  ).rows;
  return (
    <div className="space-y-6">
      <div>
        <p className="overline">RINGKASAN PENYELENGGARA</p>
        <h1 className="mt-1">{event.name}</h1>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Kontingen", stats.teams, "/admin?view=teams", "Lihat tim"],
          [
            "Berkas menunggu",
            stats.docs,
            "/admin/athletes?status=PENDING",
            "Periksa berkas",
          ],
          [
            "Pembayaran masuk",
            stats.payments,
            "/admin/payments?status=WAITING_CONFIRMATION",
            "Validasi transfer",
          ],
          [
            "Belum ditimbang",
            stats.weigh,
            "/admin/weigh-in?status=NOT_CHECKED",
            "Buka meja timbang",
          ],
        ].map(([label, count, path, action]) => (
          <Link className="panel metric" href={link(path)} key={path}>
            <span>{label}</span>
            <b>{count}</b>
            <strong className="accent">{action} ›</strong>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="panel">
          <div className="flex justify-between gap-3 mb-4">
            <h2 className="font-bold text-lg">Antrean pertandingan</h2>
            <Link className="accent" href={link("/admin/live?tab=match")}>
              Jadwal Tanding
            </Link>
          </div>
          {upcoming.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Waktu lokal</th>
                    <th>Arena</th>
                    <th>Partai</th>
                    <th>Babak</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((g) => (
                    <tr key={g.arena + g.match_number}>
                      <td>{g.scheduled?.replace("T", " ") ?? "—"}</td>
                      <td>{g.arena}</td>
                      <td>
                        <Link
                          href={link(
                            "/admin/live?tab=match&q=" + g.match_number,
                          )}
                        >
                          #{g.match_number}
                        </Link>
                      </td>
                      <td>{g.round_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted py-8">Belum ada pertandingan dalam antrean.</p>
          )}
        </section>
        <section className="panel space-y-4">
          <h2 className="font-bold text-lg">Operasional</h2>
          <Link className="block accent" href={link("/admin/live?tab=weigh")}>
            Impor data timbang
          </Link>
          <Link
            className="block accent"
            href={link("/admin/live?tab=transfer")}
          >
            Kelola mutasi atlet
          </Link>
          <Link className="block accent" href={link("/admin/live?tab=arena")}>
            Buka layar arena
          </Link>
          <Link
            className="block border-t pt-4"
            href={link("/admin/payments?status=APPROVED")}
          >
            <span className="muted">Dana terverifikasi</span>
            <strong className="block text-xl">
              {formatRupiah(Number(stats.revenue))}
            </strong>
          </Link>
        </section>
      </div>
    </div>
  );
}
