import { Dialog } from "@/components/ui/dialog";
import { changeTeamAccess } from "./_components/team-access";
import { TeamDocuments, teamDocuments } from "./_components/team-documents";
import { RegistrationControls } from "./_components/registration-controls";
import { Wallet, FileCheck, Scale, Trophy, Users, UserRound, Swords } from "lucide-react";
import { Metrics } from "@/components/ui/metrics";
import { PageHeader } from "@/components/ui";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";
import { listing, StatusBadge, type Params } from "./_lib/list";

export default async function Overview(props: Params) {
  const { registrationError } = await props.searchParams;
  const staff = await requireStaffSession();
  const { event, id, like, q, status, view, filters, pager, offset } =
    await listing(props);

  if (!event) {
    return (
      <section className="panel empty-state space-y-3">
        <h1>Belum ada event turnamen</h1>
        <p>
          Buat event terlebih dahulu untuk mengelola pendaftaran, timbang badan,
          dan pertandingan.
        </p>
        {staff.role !== "PANITIA" && (
          <div>
            <Link className="primary" href="/admin/setup?event=new">
              Tambah Event Baru
            </Link>
          </div>
        )}
      </section>
    );
  }

  const link = (path: string) =>
    path + (path.includes("?") ? "&" : "?") + "event=" + id;

  if (view === "teams") {
    const teams = (
      await db.execute<{
        id: string;
        admin_override_open: boolean;
        name: string;
        city: string;
        province: string;
        status: string;
        total: string;
      }>(
        sql`select c.id,c.admin_override_open,c.name,c.city,c.province,c.status,count(r.person) total
        from contingents c left join tournament.roster r on r.represented=c.id and r.event_id=c.event_id
        where c.event_id=${id} and concat_ws(' ',c.name,c.city,c.province) ilike ${like}
        and (${!status} or c.status::text=${status})
        group by c.id order by c.name,c.id limit 21 offset ${offset}`,
      )
    ).rows;
    const documents = await teamDocuments(teams.slice(0, 20).map((t) => t.id));
    return (
      <section className="panel">
        <div className="page-head">
          <div>
            <p className="overline">PENDAFTARAN · {event.name}</p>
            <h1 className="mt-1">Kontingen & Tim</h1>
            <p className="muted text-sm mt-1">
              Daftar kontingen terdaftar dan jumlah atlet yang mewakili
              masing-masing tim pada event ini.
            </p>
          </div>
          <Link className="btn-secondary" href={link("/admin/payments")}>
            Validasi Pembayaran
          </Link>
        </div>

        {registrationError && <p role="alert" className="alert-error">{registrationError}</p>}
        {filters(
          ["UNLOCKED", "PENDING_VERIFICATION", "LOCKED"],
          "teams",
          "Cari nama kontingen atau kota…",
        )}

        {teams.length === 0 ? (
          <div className="empty-state">
            {q || status
              ? "Tidak ada kontingen yang sesuai dengan filter aktif."
              : "Belum ada kontingen yang mendaftar pada event ini."}
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Kontingen</th>
                  <th>Kota / Provinsi</th>
                  <th>Atlet Mewakili</th>
                  <th>Status Akun</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {teams.slice(0, 20).map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.name}</strong>
                    </td>
                    <td>
                      {t.city}
                      {t.province ? `, ${t.province}` : ""}
                    </td>
                    <td>{t.total} atlet</td>
                    <td>
                      <StatusBadge value={t.status} />
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          href={link(
                            "/admin/athletes?q=" + encodeURIComponent(t.name),
                          )}
                        >
                          Lihat atlet
                        </Link>
                        <Link
                          href={link(
                            "/admin/payments?q=" + encodeURIComponent(t.name),
                          )}
                        >
                          Tagihan
                        </Link>
                        <TeamDocuments team={t.name} documents={documents.filter((d) => d.team === t.id)} />
                        {staff.role === "ADMIN" && (
                          <Dialog title="Akses Pendaftaran Kontingen" label={t.admin_override_open ? "Tutup Akses" : "Buka Akses"} className="btn-secondary">
                            <form className="space-y-3" action={changeTeamAccess}>
                              <input type="hidden" name="teamId" value={t.id} />
                              <input type="hidden" name="eventId" value={id} />
                              <input type="hidden" name="intent" value={t.admin_override_open ? "close" : "open"} />
                              <label className="form-field">Alasan<input name="reason" required maxLength={500} /></label>
                              <button className="primary" type="submit">Simpan Akses</button>
                            </form>
                          </Dialog>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </RecordTable>
          </div>
        )}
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
 union all select concat('Arena ',arena,' · Partai #',match_number),match_number::text,'Pertandingan','/admin/schedule' from matches where event_id=${id}
 ) results where label ilike ${like} order by kind,label limit 21 offset ${offset}`)
    ).rows;
    return (
      <section className="panel">
        <div className="page-head">
          <div>
            <p className="overline">PENCARIAN GLOBAL · {event.name}</p>
            <h1 className="mt-1">Hasil Pencarian</h1>
          </div>
        </div>
        {filters([], "", "Cari atlet, kontingen, tagihan, atau partai…")}
        {found.length === 0 ? (
          <div className="empty-state">
            Tidak ditemukan data untuk kata kunci &ldquo;{q}&rdquo; pada event
            ini.
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Data</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {found.slice(0, 20).map((r, i) => (
                  <tr key={i}>
                    <td>
                      <span className="badge badge-neutral">{r.kind}</span>
                    </td>
                    <td>
                      <strong>{r.label}</strong>
                    </td>
                    <td>
                      <Link
                        href={link(r.path) + "&q=" + encodeURIComponent(r.term)}
                      >
                        Buka modul ›
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </RecordTable>
          </div>
        )}
        {pager(found.length)}
      </section>
    );
  }

  const committee = staff.role === "PANITIA";
  const [statsResult, upcomingResult, recentLogsResult] = await Promise.all([
    db.execute<Record<string, string>>(sql`with teams as (select id from contingents where event_id=${id})
 select (select count(*) from teams) teams,
    (select count(*) from contingents where event_id=${id} and status='UNLOCKED') active,
    (select count(*) from athletes where contingent_id in(select id from teams)) athletes,
    (select count(*) from athletes where contingent_id in(select id from teams) and doc_status='VERIFIED') verified,
    (select count(*) from matches where event_id=${id}) matches,
    (select count(*) from matches where event_id=${id} and winner_corner is null) pending,
    (select count(*) from competition_classes where event_id=${id} and is_active) classes,
    (select count(*) from invoices where contingent_id in(select id from teams) and status='APPROVED') paid,
    (select count(*) from invoices where contingent_id in(select id from teams) and status='UNPAID') unpaid,
 (select count(*) from athletes where contingent_id in(select id from teams) and doc_status='PENDING') docs,
 (select count(*) from invoices where contingent_id in(select id from teams) and status='WAITING_CONFIRMATION') payments,
 (select coalesce(sum(total_amount),0) from invoices where contingent_id in(select id from teams) and status='APPROVED') revenue,
 (select count(*) from tournament.entrants a left join weigh_in_logs w on w.entry_id=a.entry and w.athlete_id=a.athlete where a.event_id=${id} and discipline='KYORUGI' and coalesce(w.result,'NOT_CHECKED')='NOT_CHECKED') weigh,
 (select count(*) from tournament.transfers where event_id=${id} and status in ('PENDING','DISPUTED')) transfers`),
    db.execute<Record<string, string>>(
      sql`select m.arena,m.match_number,m.scheduled,m.round_label,c.code
      from matches m join competition_classes c on c.id=m.competition_class_id
      where m.event_id=${id} and m.winner_corner is null
      order by m.scheduled,m.match_number limit 6`,
    ),
    committee
      ? Promise.resolve({ rows: [] as Array<{ seq: string; changed: string; action: string; name: string | null; reason: string | null; before_value: unknown; after_value: unknown }> })
      : db.execute<{
          seq: string;
          changed: string;
          action: string;
          name: string | null;
          reason: string | null;
          before_value: unknown;
          after_value: unknown;
        }>(sql`
          select h.seq::text,
            to_char(h.changed at time zone ${event.zone}, 'DD Mon HH24:MI:SS') as changed,
            h.action, u.name, h.reason, h.before_value, h.after_value
          from tournament.history h
          left join users u on u.id = h.actor
          where h.event_id = ${id} or h.event_id is null
          order by h.seq desc
          limit 5
        `),
  ]);

  const [stats] = statsResult.rows;
  const upcoming = upcomingResult.rows;
  const recentLogs = recentLogsResult.rows;
  const tasks = [
    [
      "Verifikasi Pembayaran",
      stats.payments,
      "/admin/payments?status=WAITING_CONFIRMATION",
    ],
    ["Verifikasi Berkas Atlet", stats.docs, "/admin/athletes?status=PENDING"],
    ["Permohonan Mutasi", stats.transfers, "/admin/athletes?tab=transfer"],
    ["Timbang Badan", stats.weigh, "/admin/weigh-in?status=NOT_CHECKED"],
    ["Input Skor Partai", stats.pending, "/admin/results"],
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title={committee ? "Dashboard Panitia" : "Dashboard"}
        description={`Ringkasan operasional event ${event.name}.`}
        actions={
          <Link
            className="primary"
            href={link(committee ? "/admin/weigh-in" : "/admin/live?tab=arena")}
          >
            {committee ? "Buka Meja Timbang" : "Buka Live Arena"}
          </Link>
        }
      />
      <RegistrationControls id={id} admin={staff.role === "ADMIN"} />
      {registrationError && <p role="alert" className="alert-error">{registrationError}</p>}
      <Metrics
        items={
          committee
            ? [
                [
                  "Pembayaran Menunggu",
                  stats.payments,
                  "Periksa bukti transfer",
                  link(tasks[0][2]),
                  Wallet,
                ],
                [
                  "Berkas Atlet Perlu Cek",
                  stats.docs,
                  "Pas foto, akta/KK, sabuk",
                  link(tasks[1][2]),
                  FileCheck,
                ],
                [
                  "Belum Timbang",
                  stats.weigh,
                  "Buka meja timbang",
                  link(tasks[3][2]),
                  Scale,
                ],
                [
                  "Partai Menunggu Skor",
                  stats.pending,
                  "Input hasil pertandingan",
                  link("/admin/results"),
                  Trophy,
                ],
              ]
            : [
                [
                  "Total Kontingen",
                  stats.teams,
                  `${stats.active} terverifikasi`,
                  link("/admin?view=teams"),
                  Users,
                ],
                [
                  "Atlet Terdaftar",
                  stats.athletes,
                  `${stats.verified} berkas terverifikasi`,
                  link("/admin/athletes"),
                  UserRound,
                ],
                [
                  "Verifikasi Pembayaran",
                  stats.payments,
                  "Menunggu konfirmasi",
                  link(tasks[0][2]),
                  Wallet,
                ],
                [
                  "Total Partai",
                  stats.matches,
                  `${stats.pending} menunggu hasil`,
                  link("/admin/schedule"),
                  Swords,
                ],
              ]
        }
      />
      {!committee && (
        <div className="grid items-start gap-4 lg:grid-cols-[1.7fr_1fr]">
          <section className="panel space-y-4">
            <h2>Progres Operasional Event</h2>
            {[
              ["Pengaturan Event & Kelas", stats.classes, stats.classes],
              ["Verifikasi Kontingen", stats.active, stats.teams],
              ["Verifikasi Berkas Atlet", stats.verified, stats.athletes],
              [
                "Hasil Pertandingan",
                String(Number(stats.matches) - Number(stats.pending)),
                stats.matches,
              ],
            ].map(([label, count, total]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[13px] font-medium">{label}</strong>
                <p className="muted text-xs">
                  {count} / {total}
                </p>
                <progress
                  aria-label={label}
                  className="block h-2 w-full"
                  max={Number(total) || 1}
                  value={count}
                />
              </div>
            ))}
          </section>
          <section className="panel space-y-3">
            <h2>Status Pembayaran Kontingen</h2>
            {[
              [stats.paid, "APPROVED"],
              [stats.payments, "WAITING_CONFIRMATION"],
              [stats.unpaid, "UNPAID"],
            ].map(([count, status]) => (
              <Link
                key={status}
                href={link("/admin/payments?status=" + status)}
                className="subpanel !flex items-center justify-between"
              >
                <strong>{count} tagihan</strong>
                <StatusBadge value={status} />
              </Link>
            ))}
            <Link className="primary w-full" href={link("/admin/payments")}>
              Buka Verifikasi Pembayaran
            </Link>
          </section>
        </div>
      )}
      <section className="panel">
        <h2>{committee ? "Antrian Tugas Prioritas" : "Antrian Verifikasi"}</h2>
        {tasks.map(([label, count, path]) => (
          <Link
            key={path}
            href={link(path)}
            className="flex items-center justify-between gap-3 border-b py-4 text-sm last:border-none"
          >
            <span>{label}</span>
            <span className="muted">{count} menunggu ›</span>
          </Link>
        ))}
      </section>
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2>Antrean Pertandingan Berikutnya</h2>
              <p className="muted text-sm">
                Partai terjadwal yang belum memiliki hasil.
              </p>
            </div>
            <Link className="btn-secondary" href={link("/admin/schedule")}>
              Semua Jadwal
            </Link>
          </div>
          {upcoming.length ? (
            <div className="table-wrap">
              <RecordTable>
                <thead>
                  <tr>
                    <th>Waktu Lokal</th>
                    <th>Arena</th>
                    <th>Partai</th>
                    <th>Kelas</th>
                    <th>Babak</th>
                  </tr>
                </thead>
                <tbody>
                  {upcoming.map((g) => (
                    <tr key={g.arena + g.match_number}>
                      <td>{g.scheduled?.replace("T", " ") ?? "—"}</td>
                      <td>Arena {g.arena}</td>
                      <td>
                        <Link
                          href={link("/admin/schedule?q=" + g.match_number)}
                        >
                          #{g.match_number}
                        </Link>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{g.code}</span>
                      </td>
                      <td>{g.round_label}</td>
                    </tr>
                  ))}
                </tbody>
              </RecordTable>
            </div>
          ) : (
            <div className="empty-state">
              Belum ada pertandingan dalam antrean aktif.
            </div>
          )}
        </section>

        <section className="panel space-y-4">
          <div>
            <h2>Pintasan & Rekapitulasi</h2>
            <p className="muted text-sm">
              Akses langsung ke modul operasional utama.
            </p>
          </div>
          <div className="grid gap-2">
            <Link
              className="btn-secondary !justify-between"
              href={link("/admin/weigh-in#import")}
            >
              <span>Impor Excel / CSV Timbang Badan</span>
              <span aria-hidden="true">›</span>
            </Link>
            <Link
              className="btn-secondary !justify-between"
              href={link("/admin/athletes?tab=transfer")}
            >
              <span>Permohonan Mutasi Tim Atlet</span>
              <span aria-hidden="true">›</span>
            </Link>
            <Link
              className="btn-secondary !justify-between"
              href={link("/admin/live?tab=report")}
            >
              <span>Klasemen & Laporan Terbit</span>
              <span aria-hidden="true">›</span>
            </Link>
            <Link
              className="btn-secondary !justify-between"
              href={link("/admin/live?tab=arena")}
            >
              <span>Layar Monitor Arena</span>
              <span aria-hidden="true">›</span>
            </Link>
          </div>
          <Link
            className="subpanel block no-underline hover:border-[var(--color-accent)]"
            href={link("/admin/payments?status=APPROVED")}
          >
            <span className="overline">DANA TERVERIFIKASI</span>
            <strong className="block text-2xl font-bold mt-1 tabular-nums">
              {formatRupiah(Number(stats.revenue))}
            </strong>
            <span className="accent text-xs">Lihat tagihan disetujui ›</span>
          </Link>
        </section>
      </div>

      {!committee && (
        <section className="panel space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2>Log Audit & Perubahan JSON Terkini</h2>
              <p className="muted text-xs">
                Klik baris log untuk memeriksa payload JSON sebelum dan sesudah.
              </p>
            </div>
            <Link className="btn-secondary" href={link("/admin/logs")}>
              Semua Log JSON ›
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <div className="empty-state">Belum ada log audit tercatat.</div>
          ) : (
            <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
              {recentLogs.map((l) => (
                <details key={l.seq} className="p-3">
                  <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono muted tabular-nums">#{l.seq}</span>
                      <span className="badge badge-neutral">{l.action}</span>
                      <strong>{l.name ?? "Sistem"}</strong>
                      {l.reason && <span className="muted">· {l.reason}</span>}
                    </span>
                    <span className="muted tabular-nums">{l.changed}</span>
                  </summary>
                  <pre className="subpanel mt-2 max-h-56 overflow-auto font-mono text-xs whitespace-pre-wrap break-all">
                    {JSON.stringify(
                      { sebelum: l.before_value, sesudah: l.after_value },
                      null,
                      2,
                    )}
                  </pre>
                </details>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
