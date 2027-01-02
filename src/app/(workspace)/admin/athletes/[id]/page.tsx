import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { allowed, normalizeTransferPolicy } from "@/lib/tournament";
import { StatusBadge } from "../../_lib/list";

export default async function Profile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await requireStaffSession();
  const canVerify = allowed(staff.role, "verify");
  const { id } = await params;

  const [a] = (
    await db.execute<Record<string, string>>(
      sql`select r.person,r.event_id,a.full_name,a.gender::text gender,a.belt_rank,a.weight_kg::text weight_kg,a.height_cm::text height_cm,
      a.birth_place,a.birth_date,a.doc_status::text doc_status,a.photo_key,a.identity_doc_key,a.belt_cert_key,
      c.name represented,orig.name registered_team,e.name event,
      (select mc.name from tournament.membership m join contingents mc on mc.id=m.team where m.person=r.person and m.since<=(now() at time zone 'Asia/Jakarta')::date order by m.since desc limit 1) current_team
      from tournament.roster r
      join athletes a on a.id=r.athlete_id
      join events e on e.id=r.event_id
      join contingents c on c.id=r.represented
      join contingents orig on orig.id=a.contingent_id
      where r.athlete_id::text=${id}`,
    )
  ).rows;
  if (!a) notFound();

  const [members, requests, history, eventSnapshot] = await Promise.all([
    db.execute<Record<string, string>>(
      sql`select m.since::text,c.name,c.city from tournament.membership m join contingents c on c.id=m.team where person=${a.person} order by m.since desc`,
    ),
    db.execute<{
      id: string;
      effective: string;
      reason: string;
      status: string;
      policy: string;
      outgoing: boolean | null;
      incoming: boolean | null;
      origin: string;
      destination: string;
      requester: string | null;
      event_name: string;
    }>(
      sql`select t.id,t.effective::text effective,t.reason,t.status,t.policy,t.outgoing,t.incoming,
      fo.name origin,fd.name destination,u.name requester,ev.name event_name
      from tournament.transfers t
      join contingents fo on fo.id=t.origin
      join contingents fd on fd.id=t.destination
      join events ev on ev.id=t.event_id
      left join users u on u.id=t.requester
      where t.person=${a.person}
      order by t.effective desc,t.id`,
    ),
    db.execute<
      Record<string, string>
    >(sql`select h.seq,to_char(h.changed at time zone 'Asia/Jakarta','DD Mon YYYY HH24:MI') changed,
 u.name actor,h.reason,h.action,
 h.after_value->>'status' status, f.name origin,d.name destination, t.effective::text,
 case when h.action='transfers INSERT' then 'Permohonan mutasi diajukan'
 when h.action='roster UPDATE' then 'Tim perwakilan event diperbarui'
 when h.after_value->>'status'='APPROVED' then 'Mutasi disetujui'
 when h.after_value->>'status'='REJECTED' then 'Mutasi ditolak'
 when h.after_value->>'status'='DISPUTED' then 'Penolakan tim · menunggu keputusan Admin'
 else 'Suara persetujuan tim tercatat' end decision
 from tournament.history h left join users u on u.id=h.actor
 left join tournament.transfers t on t.id::text=h.after_value->>'id'
 left join contingents f on f.id::text=coalesce(h.after_value->>'origin',h.before_value->>'represented')
 left join contingents d on d.id::text=coalesce(h.after_value->>'destination',h.after_value->>'represented')
 where h.action in('transfers INSERT','transfers UPDATE','roster UPDATE') and h.after_value->>'person'=${a.person}
 order by h.seq desc`),
    db.execute<Record<string, string>>(
      sql`select e.name event_name,c.name represented_team,r.athlete_id::text athlete_id
      from tournament.roster r
      join events e on e.id=r.event_id
      join contingents c on c.id=r.represented
      where r.person=${a.person}
      order by e.created_at desc`,
    ),
  ]);

  const voteText = (v: boolean | null) =>
    v == null ? "Menunggu" : v ? "Setuju" : "Menolak";

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <Link
            className="accent text-sm"
            href={`/admin/athletes?event=${a.event_id}`}
          >
            ‹ Kembali ke Daftar Atlet
          </Link>
          <h1 className="mt-1">{a.full_name}</h1>
          <p className="muted text-sm mt-1">
            Event: <strong>{a.event}</strong> · Tim diwakili pada event ini:{" "}
            <strong>{a.represented}</strong>
          </p>
        </div>
        <div className="row-actions">
          <Link
            className="primary"
            href={
              "/admin/live?tab=transfer&event=" +
              a.event_id +
              "&q=" +
              encodeURIComponent(a.full_name)
            }
          >
            Ajukan / Tinjau Mutasi Tim
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="panel space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Identitas & Snapshot Event</h2>
            <StatusBadge value={a.doc_status} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="subpanel">
              <span className="overline">TIM AKTIF SAAT INI</span>
              <strong>{a.current_team || a.represented}</strong>
            </div>
            <div className="subpanel">
              <span className="overline">SNAPSHOT TIM EVENT INI</span>
              <strong>{a.represented}</strong>
              {a.registered_team !== a.represented && (
                <small className="muted text-xs">
                  Pendaftar awal: {a.registered_team}
                </small>
              )}
            </div>
            <div className="subpanel">
              <span className="overline">PROFIL TANDING</span>
              <span>
                {a.gender === "M" ? "Putra (M)" : "Putri (F)"} · Sabuk{" "}
                <strong>{a.belt_rank}</strong>
              </span>
              <span className="muted text-xs">
                {a.weight_kg} kg · {a.height_cm} cm
              </span>
            </div>
            <div className="subpanel">
              <span className="overline">ID STABIL IMPOR TIMBANG</span>
              <code className="text-xs break-all font-mono">{id}</code>
              <span className="muted text-xs">
                ID Identitas Atlet: {a.person.slice(0, 8)}…
              </span>
            </div>
          </div>

          {canVerify && (
            <div className="pt-2 border-t border-slate-200/80 space-y-2 text-sm">
              <p className="overline">DATA KELAHIRAN & BERKAS TERVERIFIKASI</p>
              <p>
                Tempat / Tanggal Lahir: <strong>{a.birth_place}</strong>,{" "}
                <strong>{a.birth_date}</strong>
              </p>
              <div className="row-actions text-xs">
                {a.photo_key && (
                  <a
                    href={`/api/files/${a.photo_key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !min-h-[32px] !py-1"
                  >
                    Pas Foto <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {a.identity_doc_key && (
                  <a
                    href={`/api/files/${a.identity_doc_key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !min-h-[32px] !py-1"
                  >
                    Akta / KK <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {a.belt_cert_key && (
                  <a
                    href={`/api/files/${a.belt_cert_key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !min-h-[32px] !py-1"
                  >
                    Sertifikat Sabuk <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="panel space-y-4">
          <div>
            <h2>Riwayat Keanggotaan Tim Bertanggal</h2>
            <p className="muted text-sm">
              Satu identitas atlet dengan riwayat afiliasi tim dan snapshot perwakilan per event.
            </p>
          </div>

          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Berlaku Sejak (WIB)</th>
                  <th>Kontingen / Klub</th>
                  <th>Kota</th>
                </tr>
              </thead>
              <tbody>
                {members.rows.map((m) => (
                  <tr key={m.since}>
                    <td className="font-mono">{m.since}</td>
                    <td>
                      <strong>{m.name}</strong>
                    </td>
                    <td>{m.city}</td>
                  </tr>
                ))}
              </tbody>
            </RecordTable>
          </div>

          {eventSnapshot.rows.length > 0 && (
            <div className="space-y-2">
              <p className="overline">SNAPSHOT TIM PER EVENT (ARSIP STABIL)</p>
              <div className="table-wrap">
                <RecordTable>
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Tim yang Diwakili</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eventSnapshot.rows.map((ev) => (
                      <tr key={ev.athlete_id}>
                        <td>{ev.event_name}</td>
                        <td>
                          <strong>{ev.represented_team}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </RecordTable>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="panel space-y-4">
        <div>
          <h2>Daftar Permohonan Mutasi Tim</h2>
          <p className="muted text-sm">
            Status pengajuan, kebijakan persetujuan, serta suara tim asal dan tim tujuan.
          </p>
        </div>

        {requests.rows.length === 0 ? (
          <div className="empty-state">
            Belum ada permohonan mutasi tim untuk atlet ini.
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Tanggal Efektif</th>
                  <th>Tim Asal → Tujuan</th>
                  <th>Pemohon & Alasan</th>
                  <th>Kebijakan & Suara Tim</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {requests.rows.map((t) => {
                  const pol = normalizeTransferPolicy(t.policy);
                  return (
                    <tr key={t.id}>
                      <td className="font-mono">{t.effective}</td>
                      <td>
                        <strong>{t.origin}</strong> →{" "}
                        <strong>{t.destination}</strong>
                        <div className="muted text-xs">{t.event_name}</div>
                      </td>
                      <td className="cell-wrap">
                        <div className="font-medium">
                          {t.requester || "Staf"}
                        </div>
                        <div className="muted text-xs">{t.reason}</div>
                      </td>
                      <td>
                        <div className="text-xs">
                          Kebijakan:{" "}
                          <strong>
                            {pol === "ORGANIZER"
                              ? "Hanya Admin"
                              : "Kedua Tim + Admin"}
                          </strong>
                        </div>
                        {pol === "BOTH_TEAMS" && (
                          <div className="muted text-xs">
                            Asal: {voteText(t.outgoing)} · Tujuan:{" "}
                            {voteText(t.incoming)}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge value={t.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </RecordTable>
          </div>
        )}
      </section>

      <section className="panel space-y-4">
        <div>
          <h2>Jejak Audit Mutasi & Perubahan Perwakilan</h2>
          <p className="muted text-sm">
            Catatan kronologis setiap pengajuan, persetujuan, penolakan, sengketa, dan penerapan ke event.
          </p>
        </div>

        {!history.rows.length ? (
          <div className="empty-state">
            Belum ada catatan audit mutasi pada atlet ini.
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Waktu (WIB)</th>
                  <th>Kejadian</th>
                  <th>Perpindahan</th>
                  <th>Pelaku</th>
                  <th>Alasan Audit</th>
                </tr>
              </thead>
              <tbody>
                {history.rows.map((h) => (
                  <tr key={h.seq}>
                    <td className="text-xs whitespace-nowrap">{h.changed}</td>
                    <td>
                      <strong>{h.decision}</strong>
                      {h.effective && (
                        <div className="muted text-xs">
                          Efektif: {h.effective}
                        </div>
                      )}
                    </td>
                    <td>
                      {h.origin} → {h.destination}
                    </td>
                    <td>{h.actor || "Sistem"}</td>
                    <td className="cell-wrap">{h.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </RecordTable>
          </div>
        )}
      </section>
    </div>
  );
}
