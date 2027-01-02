import { OFFICIAL_DUTIES } from "@/lib/officials";
import { Dialog } from "@/components/ui/dialog";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession, requireStaffSession } from "@/lib/auth";
import { allowed, normalizeTransferPolicy } from "@/lib/tournament";
import {
  columns,
  xlsxTemplateDataUri,
  type Kind,
  type validate,
} from "@/lib/imports";
import { operate } from "@/actions/live";
import {
  WeighImportPanel,
  type WeighDraft,
} from "../../_components/weigh-import-panel";
import { StatusBadge } from "../../_lib/list";
import { ArenaRefresh } from "@/components/arena-refresh";
import { Print } from "./tools";
import "./live.css";

const rows = async <T extends Record<string, unknown> = Record<string, string>>(
  q: ReturnType<typeof sql>,
) => (await db.execute<T>(q)).rows;

const hidden = (name: string, value: string) => (
  <input type="hidden" name={name} value={value} />
);

const reasonField = (
  required = true,
  label = "Alasan Audit",
  placeholder = "Tulis alasan tindakan atau koreksi…",
) => (
  <label className="form-field">
    <span>
      {label}
      {required ? " (Wajib)" : ""}
    </span>
    <input required={required} name="reason" placeholder={placeholder} />
  </label>
);

const confirmBox = (label = "Saya telah memeriksa data dan mengonfirmasi") => (
  <label className="checkbox-row">
    <input required type="checkbox" name="confirm" value="yes" />
    <span>{label}</span>
  </label>
);

const labels: Record<
  string,
  { overline: string; title: string; desc: string }
> = {
  match: {
    overline: "HASIL PERTANDINGAN",
    title: "Input & Publikasi Hasil",
    desc: "Catat skor pemenang, terbitkan hasil resmi ke klasemen, dan kelola penguncian otomatis H+1.",
  },
  weigh: {
    overline: "TIMBANG BADAN",
    title: "Log Impor & Koreksi Jadwal Timbang",
    desc: "Impor data timbang Excel/CSV, tinjau riwayat sumber berkas & operator, atau koreksi waktu sesi terjadwal.",
  },
  transfer: {
    overline: "ATLET & OFISIAL",
    title: "Mutasi Tim Atlet",
    desc: "Kelola permohonan pindah kontingen/klub tanpa mengubah riwayat hasil terbit atau sertifikat masa lalu.",
  },
  official: {
    overline: "ATLET & OFISIAL",
    title: "Coach & Official",
    desc: "Daftar pelatih dan ofisial resmi yang mendampingi kontingen pada event ini.",
  },
  arena: {
    overline: "PERTANDINGAN",
    title: "Antrian Pertandingan",
    desc: "Tampilan langsung partai dan skor yang diperbarui otomatis setiap 10 detik.",
  },
  report: {
    overline: "LAPORAN",
    title: "Klasemen Kontingen",
    desc: "Rekapitulasi peringkat kontingen berdasarkan kemenangan hasil pertandingan yang telah diterbitkan.",
  },
  certificate: {
    overline: "LAPORAN",
    title: "Cetak Piagam",
    desc: "Daftar sertifikat kemenangan resmi berdasarkan snapshot peserta dan tim saat publikasi.",
  },
  history: {
    overline: "PENGATURAN",
    title: "Riwayat Audit Sistem",
    desc: "Jejak audit lengkap impor, koreksi, persetujuan, penguncian H+1, dan override Admin.",
  },
};

export default async function Live({
  searchParams,
  scheduleOnly = false,
  transferOnly = false,
}: {
  searchParams: Promise<Record<string, string>>;
  scheduleOnly?: boolean;
  transferOnly?: boolean;
}) {
  const p = await searchParams,
    user = scheduleOnly ? await requireStaffSession() : await requireSession();
  const team = user.role === "KONTINGEN",
    isAdmin = user.role === "ADMIN";
  const can = (task: string) => allowed(user.role, task);

  const events = await rows<{
    id: string;
    name: string;
    slug: string;
    zone: string;
    final_day: string | null;
    cutoff: string;
    registration_open: boolean;
    transfer_policy: string;
    allow_exceptions: boolean;
    started: boolean;
    locked: boolean;
    past_deadline: boolean;
    deadline: string | null;
    unlocked_until: string | null;
  }>(sql`select id,name,slug,zone,final_day,cutoff,registration_open,transfer_policy,allow_exceptions,
 tournament.started(events) started,
 tournament.is_locked(events) locked,
 coalesce(clock_timestamp()>=tournament.deadline(events),false) past_deadline,
 to_char(tournament.deadline(events) at time zone zone,'DD Mon YYYY · HH24:MI') deadline,
 to_char(unlocked_until at time zone zone,'DD Mon YYYY · HH24:MI') unlocked_until
 from events where not ${team}
 or id in(select event_id from tournament.transfers where origin=${user.contingentId ?? null} or destination=${user.contingentId ?? null})
 or id in(select event_id from contingents where owner_user_id=${user.userId})
 order by created_at desc,id`);

  const e = events.find((x) => x.id === p.event) ?? events[0];
  if (!e) {
    return (
      <section className="panel empty-state space-y-3">
        <h1>{scheduleOnly ? "Jadwal Pertandingan" : "Belum ada event"}</h1>
        <p>Belum ada event aktif yang dapat diakses.</p>
        {can("manage") && (
          <div>
            <Link className="primary" href="/admin/setup?event=new">
              Tambah Event
            </Link>
          </div>
        )}
      </section>
    );
  }

  const tabs = team || transferOnly
    ? ["transfer"]
    : [
        ...(can("match") ? ["match"] : []),
        ...(can("weigh") ? ["weigh"] : []),
        ...(can("transfer") ? ["transfer"] : []),
        ...(can("manage") ? ["official"] : []),
        "arena",
        "report",
        "certificate",
        ...(can("manage") ? ["history"] : []),
      ];

  const tab = transferOnly ? "transfer" : scheduleOnly ? "match" : tabs.includes(p.tab) ? p.tab : tabs[0],
    locked = Boolean(e.locked),
    edit = !locked || isAdmin;
  const page = Math.min(100000, Math.max(1, parseInt(p.page) || 1)),
    offset = (page - 1) * 20,
    q = p.q?.trim() ?? "",
    statusFilter = p.status?.trim() ?? "",
    like = "%" + q + "%";

  const athletePath = team ? "/dashboard/athletes" : "/admin/athletes";
  const basePath = transferOnly ? athletePath : scheduleOnly ? "/admin/schedule" : "/admin/live";
  const url = (t: string, n = 1, extra: Record<string, string> = {}) => {
    const next = new URLSearchParams();
    next.set("event", e.id);
    if (!scheduleOnly) next.set("tab", t);
    const nextQ = extra.q !== undefined ? extra.q : t === tab ? q : "";
    const nextFilter =
      extra.filter !== undefined
        ? extra.filter
        : t === tab
          ? (p.filter ?? "")
          : "";
    const nextStatus =
      extra.status !== undefined ? extra.status : t === tab ? statusFilter : "";
    if (nextQ) next.set("q", nextQ);
    if (nextFilter) next.set("filter", nextFilter);
    if (nextStatus) next.set("status", nextStatus);
    if (n > 1) next.set("page", String(n));
    return `${t === "transfer" ? athletePath : basePath}?${next.toString()}`;
  };

  const fields = (action: string, id = "") => (
    <>
      {hidden("eventId", e.id)}
      {hidden("tab", tab)}
      {scheduleOnly && hidden("workspace", "schedule")}
      {hidden("action", action)}
      {hidden("id", id)}
    </>
  );

  let more = false;
  let shownCount = 0;
  function paginate<T>(values: T[]) {
    more = values.length > 20;
    const sliced = values.slice(0, 20);
    shownCount = sliced.length;
    return sliced;
  }

  let content;
  if (tab === "match" || tab === "weigh" || tab === "arena") {
    const kind: Kind = tab === "weigh" ? "weigh" : "match",
      keys = columns[kind];
    const [draft] =
      p.draft && tab !== "arena"
        ? await rows<{ rows: ReturnType<typeof validate>; file: string }>(
            sql`select rows,file from tournament.drafts where id::text=${p.draft} and created>now()-interval '1 hour' and actor=${user.userId} and event_id=${e.id} and kind=${kind} and confirmed is null`,
          )
        : [];
    const previewPage = Math.max(
      1,
      Math.min(
        Number.parseInt(p.preview) || 1,
        Math.ceil((draft?.rows.length || 1) / 25),
      ),
    );

    const data =
      kind === "weigh"
        ? await rows(
            sql`select w.id,w.xmin::text version,u.name operator,
            to_char(w.checked_at at time zone ${e.zone},'DD Mon YYYY HH24:MI') recorded,
            a.athlete athlete_id,a.name,a.team,a.code,w.scheduled,w.source,w.measured_weight_kg kg,w.result::text result
            from weigh_in_logs w
            left join users u on u.id=w.checked_by_user_id
            join tournament.entrants a on a.entry=w.entry_id and a.athlete=w.athlete_id
            where a.event_id=${e.id}
            and concat_ws(' ',a.name,a.team,a.code,w.source) ilike ${like}
            and (${!statusFilter} or w.result::text=${statusFilter})
            order by w.scheduled,w.id limit 21 offset ${offset}`,
          )
        : await rows(sql`select m.id,m.xmin::text version,m.arena,m.match_number,m.round_label,m.scheduled,m.source,c.code,
 coalesce(pb.athletes,b.athletes) blue,coalesce(pb.team,b.team) bt,
 coalesce(pr.athletes,r.athletes) red,coalesce(pr.team,r.team) rt,
 case when m.published then 'Terbit' else 'Draf' end state,
 case when not ${scheduleOnly} and (m.published or ${tab === "match"}) then m.score_summary end score,
 case when not ${scheduleOnly} and (m.published or ${tab === "match"}) then m.winner_corner end winner,
 case when m.winner_corner is null and not m.published then 'yes' else 'no' end as reschedulable
 from matches m
 join competition_classes c on c.id=m.competition_class_id
 left join tournament.sides b on b.entry=m.blue_entry_id
 left join tournament.sides r on r.entry=m.red_entry_id
 left join tournament.published_sides pb on m.published and pb.match_id=m.id and pb.entry=m.blue_entry_id
 left join tournament.published_sides pr on m.published and pr.match_id=m.id and pr.entry=m.red_entry_id
 where m.event_id=${e.id}
 and concat_ws(' ',m.arena,m.match_number,c.code,b.athletes,r.athletes,b.team,r.team) ilike ${like}
 and (${!p.filter} or lower(m.arena)=lower(${p.filter ?? ""}))
 and (${!statusFilter} or (case when m.published then 'Terbit' else 'Draf' end)=${statusFilter})
 order by m.scheduled,m.match_number,m.id limit 21 offset ${offset}`);

    content = (
      <>
        {tab === "arena" ? (
          <>
            <ArenaRefresh />
            <Link
              className="primary justify-self-start"
              href={`/jadwal?event=${e.id}`}
            >
              Buka Layar Publik Arena
            </Link>
            {data.length === 0 ? (
              <div className="panel empty-state">
                Belum ada pertandingan terjadwal di arena ini.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paginate(data).map((g) => (
                  <article key={g.id} className="arena">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                      <span>
                        Arena {g.arena} · Partai #{g.match_number} · {g.code} ·{" "}
                        {g.round_label}
                      </span>
                      <span>{g.scheduled?.replace("T", " ") ?? "—"}</span>
                    </div>
                    <div className="grid gap-3 my-3">
                      {[
                        ["BLUE", "corner-blue", g.blue, g.bt],
                        ["RED", "corner-red", g.red, g.rt],
                      ].map(([side, clsName, athName, teamName]) => (
                        <div key={side} className={`rounded-xl p-4 ${clsName}`}>
                          <div className="text-xs uppercase opacity-80">
                            {side === "BLUE" ? "Sudut Biru" : "Sudut Merah"}
                          </div>
                          <strong className="block text-sm mt-0.5">
                            {athName ?? "Menunggu pemenang"}
                          </strong>
                          <span className="text-sm opacity-90">
                            {teamName ?? "—"}
                          </span>
                          {g.winner === side && (
                            <span className="ml-2 inline-block rounded bg-white/20 px-2 py-0.5 text-xs font-bold">
                              PEMENANG
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="text-sm font-semibold muted">
                      Skor: {g.score ?? "Menunggu hasil resmi"}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : kind === "weigh" ? (
          <>
            {edit && can("import") && (
              <WeighImportPanel
                eventId={e.id}
                eventSlug={e.slug}
                locked={locked}
                workspace="live"
                draftId={p.draft}
                draft={draft as WeighDraft | undefined}
                previewPage={previewPage}
                openByDefault={true}
                baseUrl={`/admin/live?tab=weigh&event=${e.id}`}
              />
            )}

            <section className="panel space-y-4">
              <div>
                <h2>Log Pembacaan & Jadwal Timbang Badan</h2>
                <p className="muted text-sm">
                  Catatan sumber berkas impor, petugas pemeriksa, waktu
                  pencatatan, dan koreksi waktu sesi.
                </p>
              </div>

              {data.length === 0 ? (
                <div className="empty-state">
                  {q || statusFilter
                    ? "Tidak ada log timbang badan yang sesuai dengan filter."
                    : "Belum ada jadwal atau hasil timbang badan tercatat."}
                </div>
              ) : (
                <div className="table-wrap">
                  <RecordTable>
                    <thead>
                      <tr>
                        <th>Atlet</th>
                        <th>Kontingen</th>
                        <th>Kelas</th>
                        <th>Jadwal Sesi</th>
                        <th>Berat & Hasil</th>
                        <th>Sumber & Petugas</th>
                        {edit && <th>Koreksi Jadwal</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {paginate(data).map((g) => (
                        <tr key={g.id}>
                          <td>
                            <Link
                              className="accent"
                              href={`/admin/athletes/${g.athlete_id}?event=${e.id}`}
                            >
                              {g.name}
                            </Link>
                          </td>
                          <td>{g.team}</td>
                          <td className="font-mono font-semibold">{g.code}</td>
                          <td>{g.scheduled?.replace("T", " ") || "—"}</td>
                          <td>
                            <StatusBadge value={g.result} />
                            {g.kg != null && (
                              <div className="font-bold mt-1">{g.kg} kg</div>
                            )}
                          </td>
                          <td className="cell-wrap text-xs">
                            <div className="font-medium">
                              {g.source || "Manual"}
                            </div>
                            <div className="muted">
                              {g.operator ? `Oleh: ${g.operator}` : "—"}
                              {g.recorded ? ` · ${g.recorded}` : ""}
                            </div>
                          </td>
                          {edit && (
                            <td>
                              <Dialog
                                title="Ubah waktu"
                                label={<> Ubah waktu </>}
                                className="btn-secondary"
                              >
                                <form
                                  action={operate}
                                  className="grid gap-2 pt-2 min-w-[220px]"
                                >
                                  {fields("correct", g.id)}
                                  {hidden("version", g.version)}
                                  <label className="form-field">
                                    <span>Waktu Jadwal</span>
                                    <input
                                      type="datetime-local"
                                      name="scheduled"
                                      defaultValue={g.scheduled ?? ""}
                                      required
                                    />
                                  </label>
                                  {reasonField(true, "Alasan Koreksi")}
                                  <div className="row-actions">
                                    <button type="submit" className="primary">
                                      Simpan
                                    </button>
                                    <button
                                      type="reset"
                                      className="btn-secondary"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                </form>
                              </Dialog>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </RecordTable>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            {edit && (scheduleOnly || Boolean(p.draft)) && (
              <>
                <Dialog
                  title="Impor Bagan PDF / XLSX"
                  label="+ Tambah atau Impor Jadwal Pertandingan"
                >
                  <div className="subpanel space-y-2 mt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm">
                        Mendukung CSV, TSV, XLSX (lembar pertama), DOCX (satu
                        tabel), dan PDF bagan Competition Area (1 halaman, maks.
                        5 MB).
                      </p>
                      <div className="row-actions">
                        <a
                          className="btn-secondary"
                          download={`jadwal-${e.slug}.xlsx`}
                          href={xlsxTemplateDataUri("match", e.slug)}
                        >
                          Templat .xlsx
                        </a>
                        <a
                          className="btn-secondary"
                          download={`jadwal-${e.slug}.csv`}
                          href={
                            "data:text/csv;charset=utf-8," +
                            encodeURIComponent(keys.join(",") + "\n")
                          }
                        >
                          Templat .csv
                        </a>
                      </div>
                    </div>
                    <p className="muted text-xs">
                      Kode event: <code>{e.slug}</code>. Jam kosong dimulai
                      pukul 08:00 dengan interval 10 menit per partai.
                    </p>
                  </div>

                  <form
                    action={operate}
                    className="grid gap-4 pt-2 sm:grid-cols-3"
                  >
                    {fields("preview")}
                    {hidden("kind", "match")}
                    <label className="form-field">
                      <span>Berkas Jadwal</span>
                      <input
                        aria-label="Berkas impor jadwal"
                        name="file"
                        type="file"
                        accept=".csv,.tsv,.xlsx,.docx,.pdf"
                        required
                      />
                    </label>
                    <label className="form-field">
                      <span>Halaman PDF (bila unggah PDF)</span>
                      <input
                        type="number"
                        name="page"
                        min="1"
                        defaultValue="1"
                      />
                    </label>
                    <label className="form-field">
                      <span>Kode Kelas PDF (bila ambigu)</span>
                      <input name="code" placeholder="Opsional" />
                    </label>
                    {locked && (
                      <div className="sm:col-span-3">
                        {reasonField(true, "Alasan Override Admin")}
                      </div>
                    )}
                    <div className="row-actions sm:col-span-3">
                      <button type="submit" className="primary">
                        Pratinjau Jadwal
                      </button>
                    </div>
                  </form>

                  <details className="subpanel mt-3">
                    <summary className="cursor-pointer text-sm font-semibold">
                      Input Partai Manual (Satu Baris)
                    </summary>
                    <form
                      action={operate}
                      className="grid gap-3 pt-3 sm:grid-cols-3 lg:grid-cols-4"
                    >
                      {fields("preview")}
                      {hidden("kind", "match")}
                      {keys.map((k) => (
                        <label key={k} className="form-field">
                          <span>{k}</span>
                          <input
                            name={k}
                            type={
                              k === "day"
                                ? "date"
                                : k === "time"
                                  ? "time"
                                  : "text"
                            }
                            defaultValue={k === "event" ? e.slug : ""}
                            required={!["time", "number"].includes(k)}
                          />
                        </label>
                      ))}
                      {locked && (
                        <div className="sm:col-span-full">
                          {reasonField(true, "Alasan Override Admin")}
                        </div>
                      )}
                      <div className="row-actions sm:col-span-full">
                        <button type="submit" className="primary">
                          Pratinjau Partai
                        </button>
                        <button type="reset" className="btn-secondary">
                          Reset
                        </button>
                      </div>
                    </form>
                  </details>
                </Dialog>

                {p.draft && !draft && (
                  <div className="alert-warn" role="alert">
                    Pratinjau jadwal telah disimpan atau kedaluwarsa. Unggah
                    ulang bila diperlukan.
                  </div>
                )}

                {draft && (
                  <section className="panel space-y-4">
                    <h2>
                      Pratinjau Jadwal · {draft.file || "Manual"} (
                      {draft.rows.length} baris)
                    </h2>
                    <div className="table-wrap preview">
                      <RecordTable>
                        <thead>
                          <tr>
                            <th>Baris</th>
                            <th>Validasi</th>
                            {keys.map((k) => (
                              <th key={k}>{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {draft.rows.map((d, i) => (
                            <tr key={i}>
                              <td>#{i + 2}</td>
                              <td
                                className={
                                  d.errors.length
                                    ? "text-red-700 font-semibold"
                                    : "accent"
                                }
                              >
                                {d.errors.join(" · ") || "✓ Valid"}
                              </td>
                              {keys.map((k) => (
                                <td key={k}>
                                  {k === "time"
                                    ? d.scheduled.slice(11)
                                    : k === "number"
                                      ? d.number
                                      : d.row[k]}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </RecordTable>
                    </div>
                    {draft.rows.some((d) => d.errors.length) ? (
                      <div className="alert-error" role="alert">
                        Perbaiki seluruh baris yang bermasalah pada berkas
                        sumber lalu unggah kembali.
                      </div>
                    ) : (
                      <form
                        className="subpanel flex flex-wrap items-center justify-between gap-4"
                        action={operate}
                      >
                        {fields("confirm", p.draft)}
                        {hidden("kind", "match")}
                        <div className="flex flex-wrap items-center gap-4">
                          {confirmBox(
                            `Konfirmasi simpan ${draft.rows.length} partai pertandingan`,
                          )}
                          {locked && reasonField(true, "Alasan Override Admin")}
                        </div>
                        <button type="submit" className="primary">
                          Simpan {draft.rows.length} Partai
                        </button>
                      </form>
                    )}
                  </section>
                )}
              </>
            )}

            <section className="panel space-y-4">
              {!scheduleOnly && (
                <div
                  className={
                    locked
                      ? "alert-error flex flex-wrap items-center justify-between gap-2"
                      : "subpanel flex flex-wrap items-center justify-between gap-2"
                  }
                >
                  <div className="text-sm">
                    <strong>
                      {locked
                        ? "Hasil Pertandingan Terkunci (H+1)"
                        : "Jadwal Penguncian Otomatis Hasil (H+1)"}
                    </strong>
                    :{" "}
                    {e.deadline
                      ? `${e.deadline} (${e.zone})`
                      : "Hari pertandingan terakhir belum ditetapkan"}
                    {e.unlocked_until && !locked
                      ? ` · Dibuka sementara oleh Admin s/d ${e.unlocked_until}`
                      : ""}
                  </div>
                  <span className="text-xs">
                    {locked
                      ? isAdmin
                        ? "Mode Override Admin aktif — setiap perubahan hasil wajib disertai alasan audit."
                        : "Hanya Admin yang dapat membuka kunci atau mengoreksi hasil terkunci."
                      : "Setelah terkunci pada H+1, hasil terbit hanya dapat dikoreksi oleh Admin dengan alasan."}
                  </span>
                </div>
              )}

              {data.length === 0 ? (
                <div className="empty-state">
                  {q || p.filter || statusFilter
                    ? "Tidak ada pertandingan yang sesuai dengan filter aktif."
                    : "Belum ada jadwal pertandingan terdaftar pada event ini."}
                </div>
              ) : (
                <div className="table-wrap">
                  <RecordTable>
                    <thead>
                      <tr>
                        <th>Partai & Arena</th>
                        <th>Waktu ({e.zone})</th>
                        <th>Kelas & Babak</th>
                        <th>Sudut Biru</th>
                        <th>Sudut Merah</th>
                        {!scheduleOnly && <th>Skor & Pemenang</th>}
                        {!scheduleOnly && <th>Status</th>}
                        {edit && <th>Tindakan</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {paginate(data).map((g) => (
                        <tr key={g.id}>
                          <td>
                            <strong>#{g.match_number}</strong>
                            <div className="muted text-xs">Arena {g.arena}</div>
                          </td>
                          <td className="whitespace-nowrap">
                            {g.scheduled?.replace("T", " ") ?? "—"}
                          </td>
                          <td>
                            <span className="font-mono font-semibold">
                              {g.code}
                            </span>
                            <div className="muted text-xs">{g.round_label}</div>
                          </td>
                          <td>
                            <strong>{g.blue || "Menunggu pemenang"}</strong>
                            <div className="muted text-xs">{g.bt || "—"}</div>
                          </td>
                          <td>
                            <strong>{g.red || "Menunggu pemenang"}</strong>
                            <div className="muted text-xs">{g.rt || "—"}</div>
                          </td>
                          {!scheduleOnly && (
                            <td>
                              {g.winner ? (
                                <>
                                  <span
                                    className={
                                      "badge " +
                                      (g.winner === "BLUE"
                                        ? "badge-accent"
                                        : "badge-danger")
                                    }
                                  >
                                    {g.winner === "BLUE"
                                      ? "Biru Menang"
                                      : "Merah Menang"}
                                  </span>
                                  <div className="font-semibold text-xs mt-1">
                                    Skor: {g.score}
                                  </div>
                                </>
                              ) : (
                                <span className="muted text-xs">
                                  Belum dicatat
                                </span>
                              )}
                            </td>
                          )}
                          {!scheduleOnly && (
                            <td>
                              <StatusBadge value={g.state} />
                              <div className="muted text-xs mt-0.5">
                                {g.source ?? "Manual"}
                              </div>
                            </td>
                          )}
                          {edit && (
                            <td>
                              {scheduleOnly ? (
                                g.reschedulable === "yes" ? (
                                  <Dialog
                                    title="Ubah jadwal"
                                    label={<> Ubah jadwal </>}
                                    className="btn-secondary"
                                  >
                                    <form
                                      action={operate}
                                      className="grid gap-2 pt-2 min-w-[220px]"
                                    >
                                      {fields("reschedule", g.id)}
                                      {hidden("version", g.version)}
                                      {hidden("returnQ", q)}
                                      {hidden("returnArena", p.filter ?? "")}
                                      {hidden("returnPage", String(page))}
                                      <label className="form-field">
                                        <span>Arena</span>
                                        <input
                                          name="arena"
                                          defaultValue={g.arena}
                                          required
                                        />
                                      </label>
                                      <label className="form-field">
                                        <span>Waktu Tanding</span>
                                        <input
                                          name="scheduled"
                                          type="datetime-local"
                                          defaultValue={g.scheduled ?? ""}
                                          required
                                        />
                                      </label>
                                      {locked &&
                                        reasonField(true, "Alasan Override Admin")}
                                      <div className="row-actions">
                                        <button
                                          type="submit"
                                          className="primary"
                                        >
                                          Simpan
                                        </button>
                                        <button
                                          type="reset"
                                          className="btn-secondary"
                                        >
                                          Batal
                                        </button>
                                      </div>
                                    </form>
                                  </Dialog>
                                ) : (
                                  <span className="muted text-xs">
                                    Hasil sudah dicatat
                                  </span>
                                )
                              ) : (
                                <div className="space-y-2 min-w-[210px]">
                                  {can("manage") &&
                                    g.winner &&
                                    g.state === "Draf" && (
                                      <Dialog
                                        title="Terbitkan hasil resmi"
                                        label={<> Terbitkan hasil resmi </>}
                                        className="btn-secondary"
                                      >
                                        <form
                                          action={operate}
                                          className="grid gap-2 pt-2"
                                        >
                                          {fields("publish", g.id)}
                                          {hidden("version", g.version)}
                                          {locked &&
                                            reasonField(
                                              true,
                                              "Alasan Override Admin",
                                            )}
                                          {confirmBox("Terbitkan ke klasemen")}
                                          <button
                                            type="submit"
                                            className="primary"
                                          >
                                            Terbitkan Hasil
                                          </button>
                                        </form>
                                      </Dialog>
                                    )}
                                  {g.blue && g.red ? (
                                    <details>
                                      <summary className="cursor-pointer accent text-xs">
                                        {g.winner
                                          ? locked
                                            ? "Override hasil (SU)"
                                            : "Koreksi hasil"
                                          : "Input skor"}
                                      </summary>
                                      <form
                                        action={operate}
                                        className="grid gap-2 pt-2"
                                      >
                                        {fields("score", g.id)}
                                        {hidden("version", g.version)}
                                        <label className="form-field">
                                          <span>Sudut Pemenang</span>
                                          <select
                                            name="winner"
                                            required
                                            defaultValue=""
                                          >
                                            <option value="">
                                              — Pilih pemenang —
                                            </option>
                                            <option value="BLUE">
                                              Sudut Biru
                                            </option>
                                            <option value="RED">
                                              Sudut Merah
                                            </option>
                                            {can("manage") && g.winner && (
                                              <option value="CLEAR">
                                                Batalkan / Kosongkan Hasil
                                              </option>
                                            )}
                                          </select>
                                        </label>
                                        <label className="form-field">
                                          <span>Ringkasan Skor</span>
                                          <input
                                            name="score"
                                            defaultValue={g.score ?? ""}
                                            placeholder="Misal: 2-0 (14-8, 11-5)"
                                          />
                                        </label>
                                        {(locked || Boolean(g.winner)) &&
                                          reasonField(
                                            true,
                                            locked
                                              ? "Alasan Override Admin"
                                              : "Alasan Koreksi Hasil",
                                          )}
                                        {confirmBox("Konfirmasi pencatatan")}
                                        <div className="row-actions">
                                          <button
                                            type="submit"
                                            className="primary"
                                          >
                                            Simpan Draf Hasil
                                          </button>
                                          <button
                                            type="reset"
                                            className="btn-secondary"
                                          >
                                            Batal
                                          </button>
                                        </div>
                                      </form>
                                    </details>
                                  ) : (
                                    <span className="muted text-xs">
                                      Menunggu peserta babak sebelumnya
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </RecordTable>
                </div>
              )}
            </section>
          </>
        )}
      </>
    );
  }

  if (tab === "transfer" || tab === "official") {
    const teams = await rows(
      sql`select id,name from contingents where event_id=${e.id} and status='UNLOCKED' order by name`,
    );
    const selectTeam = (name: string, excludeId?: string) => (
      <label className="form-field">
        <span>{name === "destination" ? "Kontingen Tujuan" : "Kontingen"}</span>
        <select name={name} required defaultValue="">
          <option value="">— Pilih kontingen —</option>
          {teams
            .filter((t) => t.id !== excludeId)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </select>
      </label>
    );

    if (tab === "official") {
      const staffList = await rows(
        sql`select o.id,o.name,o.duty,c.name team from tournament.officials o join contingents c on c.id=o.team where o.event_id=${e.id} and concat_ws(' ',o.name,c.name,o.duty) ilike ${like} order by o.name,o.id limit 21 offset ${offset}`,
      );
      content = (
        <section className="panel space-y-4">
          {edit && (
            <Dialog
              title="Tambah Pelatih atau Ofisial Kontingen"
              label={<> + Tambah Pelatih atau Ofisial Kontingen </>}
              className="primary"
            >
              <form action={operate} className="grid gap-4 pt-3 sm:grid-cols-3">
                {fields("official")}
                {selectTeam("team")}
                <label className="form-field">
                  <span>Nama Lengkap</span>
                  <input
                    required
                    name="name"
                    placeholder="Nama pelatih/ofisial"
                  />
                </label>
                <label className="form-field">
                  <span>Jabatan</span>
                  <select name="duty">
                    {OFFICIAL_DUTIES.map((duty) => (
                      <option key={duty}>{duty}</option>
                    ))}
                  </select>
                </label>
                {locked && (
                  <div className="sm:col-span-3">
                    {reasonField(true, "Alasan Override Admin")}
                  </div>
                )}
                <div className="row-actions sm:col-span-3">
                  <button type="submit" className="primary">
                    Simpan Ofisial
                  </button>
                  <button type="reset" className="btn-secondary">
                    Batal
                  </button>
                </div>
              </form>
            </Dialog>
          )}

          {staffList.length === 0 ? (
            <div className="empty-state">
              {q
                ? "Tidak ada pelatih/ofisial yang sesuai pencarian."
                : "Belum ada pelatih atau ofisial tercatat pada event ini."}
            </div>
          ) : (
            <div className="table-wrap">
              <RecordTable>
                <thead>
                  <tr>
                    <th>Nama</th>
                    <th>Jabatan</th>
                    <th>Kontingen</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(staffList).map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{s.duty}</span>
                      </td>
                      <td>{s.team}</td>
                    </tr>
                  ))}
                </tbody>
              </RecordTable>
            </div>
          )}
        </section>
      );
    } else {
      const transfers = await rows<{
        id: string;
        policy: string;
        origin_id: string;
        destination_id: string;
        status: string;
        reason: string;
        effective: string;
        athlete_id: string;
        name: string;
        requester: string;
        requester_id: string;
        review_requested: boolean;
        origin: string;
        destination: string;
        represented_id: string;
        represented: string;
        incoming: boolean | null;
        outgoing: boolean | null;
      }>(sql`select t.id,t.policy,t.origin origin_id,t.destination destination_id,t.status,t.reason,t.effective::text,
 r.athlete_id::text athlete_id,a.full_name name,t.requester::text requester_id,t.review_requested,(select name from users where id=t.requester) requester,
 f.name origin,d.name destination,r.represented::text represented_id,rep.name represented,t.incoming,t.outgoing
 from tournament.transfers t
 join tournament.roster r on t.person=r.person and r.event_id=t.event_id
 join athletes a on a.id=r.athlete_id
 join contingents f on f.id=t.origin
 join contingents d on d.id=t.destination
 join contingents rep on rep.id=r.represented
 where t.event_id=${e.id}
 and (${!team} or ${user.contingentId ?? null} in(t.origin,t.destination))
 and concat_ws(' ',a.full_name,f.name,d.name,t.status) ilike ${like}
 and (${!statusFilter} or t.status=${statusFilter})
 order by t.effective desc,t.id limit 21 offset ${offset}`);

      const roster =
        await rows(sql`select a.id,a.full_name name,m.team,c.name origin,t.name represented,m.since::text since
 from tournament.roster r
 join athletes a on a.id=r.athlete_id
 join lateral(select team,since from tournament.membership where person=r.person and since<=(now() at time zone 'Asia/Jakarta')::date order by since desc limit 1) m on true
 join contingents c on c.id=m.team
 join contingents t on t.id=r.represented
 where r.event_id=${e.id}
 and (${!team} or m.team=${user.contingentId ?? null})
 and concat_ws(' ',a.full_name,c.name,t.name) ilike ${like}
 order by a.full_name,a.id limit 21 offset ${offset}`);

      const voteLabel = (v: boolean | null) =>
        v == null ? "Menunggu" : v ? "Setuju" : "Menolak";

      content = (
        <>
          <section className="panel space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2>Daftar Permohonan & Persetujuan Mutasi Tim</h2>
                <p className="muted text-sm">
                  Admin dapat memutuskan permohonan baru langsung atau meminta tinjauan tim tujuan.
                  Permohonan lama mengikuti kebijakan saat diajukan.
                </p>
              </div>
              <span className="badge badge-neutral">
                {e.registration_open && !e.started
                  ? "Pendaftaran Terbuka"
                  : "Pendaftaran Tutup / Tanding Dimulai"}
              </span>
            </div>

            {!transfers.length ? (
              <div className="empty-state">
                Tidak ada permohonan mutasi tim yang sesuai dengan filter.
              </div>
            ) : (
              <div className="table-wrap">
                <RecordTable>
                  <thead>
                    <tr>
                      <th>Atlet</th>
                      <th>Perpindahan Tim</th>
                      <th>Efektif & Alasan</th>
                      <th>Suara & Kebijakan</th>
                      <th>Status</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginate(transfers).map((t) => {
                      const reqPolicy = normalizeTransferPolicy(t.policy);
                      const canTeamVote =
                        team &&
                        reqPolicy === "BOTH_TEAMS" &&
                        t.status === "PENDING" &&
                        (user.contingentId === t.origin_id
                          ? t.outgoing == null
                          : user.contingentId === t.destination_id
                            ? t.incoming == null
                            : false);
                      const canAdminDecide =
                        isAdmin && ["PENDING", "DISPUTED"].includes(t.status);
                      const canReview = team && reqPolicy === "ORGANIZER" && t.status === "PENDING" &&
                        t.review_requested && t.destination_id === user.contingentId && t.incoming === null;
                      const canDecide = canAdminDecide || canTeamVote || canReview;

                      const alreadyApplied =
                        t.represented_id === t.destination_id;
                      const preCloseEligible =
                        e.registration_open && !e.started;
                      const postCloseAdminEligible =
                        isAdmin && e.allow_exceptions;
                      const canApplyToEvent =
                        !team &&
                        can("approve") &&
                        edit &&
                        t.status === "APPROVED" &&
                        !alreadyApplied &&
                        (preCloseEligible || postCloseAdminEligible);

                      return (
                        <tr key={t.id}>
                          <td>
                            {!team ? (
                              <Link
                                className="accent"
                                href={`/admin/athletes/${t.athlete_id}?event=${e.id}`}
                              >
                                {t.name}
                              </Link>
                            ) : (
                              <strong>{t.name}</strong>
                            )}
                            <div className="muted text-xs">
                              Tim event: {t.represented}
                            </div>
                          </td>
                          <td>
                            <strong>{t.origin}</strong> →{" "}
                            <strong>{t.destination}</strong>
                          </td>
                          <td className="cell-wrap">
                            <div className="font-mono text-xs font-semibold">
                              Efektif: {t.effective}
                            </div>
                            <div className="text-xs mt-0.5">{t.reason}</div>
                            <div className="muted text-xs">
                              Pemohon: {t.requester}
                            </div>
                          </td>
                          <td className="text-xs">
                            <div className="font-semibold">
                              {reqPolicy === "ORGANIZER"
                                ? "Hanya Admin"
                                : "Kedua Tim + Admin"}
                            </div>
                            {(reqPolicy === "BOTH_TEAMS" || t.review_requested) && (
                              <div className="muted mt-0.5">
                                Asal: {voteLabel(t.outgoing)} · Tujuan:{" "}
                                {voteLabel(t.incoming)}
                              </div>
                            )}
                          </td>
                          <td>
                            <StatusBadge value={t.status} />
                            {alreadyApplied && (
                              <div className="text-xs font-semibold text-emerald-700 mt-1">
                                ✓ Diterapkan ke event
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="space-y-2 min-w-[230px]">
                              {isAdmin && t.status === "PENDING" && reqPolicy === "ORGANIZER" && !t.review_requested &&
                                <form action={operate}>{fields("transfer-review", t.id)}
                                  <button className="btn-secondary" type="submit">Minta Tinjauan Tim Tujuan</button>
                                </form>}
                              {team && t.status === "PENDING" && t.requester_id === user.userId &&
                                <form action={operate}>{fields("transfer-cancel", t.id)}
                                  <button className="btn-secondary" type="submit">Batalkan Permohonan</button>
                                </form>}
                              {canDecide && (
                                <details open={canTeamVote}>
                                  <summary className="cursor-pointer accent text-xs font-semibold">
                                    {canAdminDecide && t.status === "DISPUTED"
                                      ? "Putuskan sengketa (Admin)"
                                      : "Berikan keputusan"}
                                  </summary>
                                  <form
                                    action={operate}
                                    className="grid gap-2 pt-2"
                                  >
                                    {fields("decision", t.id)}
                                    {reasonField(true, "Alasan Keputusan")}
                                    {confirmBox("Konfirmasi keputusan mutasi")}
                                    <label className="form-field">
                                      Keputusan
                                      <select name="decision" required defaultValue="">
                                        <option value="" disabled>Pilih keputusan</option>
                                        <option value="yes">Setujui</option>
                                        <option value="no">Tolak</option>
                                      </select>
                                    </label>
                                    <button type="submit" className="primary">Kirim Keputusan</button>
                                  </form>
                                </details>
                              )}

                              {canApplyToEvent && (
                                <details>
                                  <summary className="cursor-pointer accent text-xs font-semibold">
                                    {preCloseEligible
                                      ? "Perbarui tim pada event ini"
                                      : "Setujui pengecualian event (Admin)"}
                                  </summary>
                                  <form
                                    action={operate}
                                    className="grid gap-2 pt-2"
                                  >
                                    {fields("exception", t.id)}
                                    {reasonField(
                                      true,
                                      preCloseEligible
                                        ? "Alasan Pembaruan Tim Event"
                                        : "Alasan Pengecualian Admin",
                                    )}
                                    {confirmBox(
                                      "Periksa kelayakan & perbarui snapshot tim event",
                                    )}
                                    <button type="submit" className="primary">
                                      Terapkan ke Event Ini
                                    </button>
                                  </form>
                                </details>
                              )}

                              {!team &&
                                t.status === "APPROVED" &&
                                !alreadyApplied &&
                                !preCloseEligible &&
                                !postCloseAdminEligible && (
                                  <span className="muted text-xs block">
                                    Pendaftaran tutup / tanding dimulai — tim
                                    event tetap <strong>{t.represented}</strong>
                                    {isAdmin && !e.allow_exceptions
                                      ? " (aktifkan izin pengecualian di Pengaturan Event bila diperlukan)."
                                      : "."}
                                  </span>
                                )}
                            </div>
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
              <h2>Ajukan Permohonan Mutasi Baru</h2>
              <p className="muted text-sm">
                Pilih atlet dari daftar kontingen aktif, tentukan tim tujuan,
                tanggal efektif mulai berlaku (WIB), dan alasan mutasi.
              </p>
            </div>

            {roster.length === 0 ? (
              <div className="empty-state">
                Tidak ada atlet yang dapat diajukan mutasi sesuai filter saat
                ini.
              </div>
            ) : (
              <div className="table-wrap">
                <RecordTable>
                  <thead>
                    <tr>
                      <th>Atlet</th>
                      <th>Tim Aktif Saat Ini</th>
                      <th>Tim Diwakili (Event)</th>
                      <th>Formulir Pengajuan Mutasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.slice(0, 20).map((a) => (
                      <tr key={a.id}>
                        <td>
                          {!team ? (
                            <Link
                              className="accent"
                              href={`/admin/athletes/${a.id}?event=${e.id}`}
                            >
                              {a.name}
                            </Link>
                          ) : (
                            <strong>{a.name}</strong>
                          )}
                        </td>
                        <td>
                          <strong>{a.origin}</strong>
                          <div className="muted text-xs">Sejak {a.since}</div>
                        </td>
                        <td>{a.represented}</td>
                        <td>
                          <Dialog
                            title="Ajukan pindah tim"
                            label={<> + Ajukan pindah tim </>}
                            className="primary"
                          >
                            <form
                              action={operate}
                              className="grid gap-2.5 pt-2 min-w-[260px]"
                            >
                              {fields("request", a.id)}
                              {hidden("origin", a.team)}
                              {selectTeam("destination", a.team)}
                              <label className="form-field">
                                <span>Tanggal Efektif Mulai (WIB)</span>
                                <input type="date" required name="effective" />
                              </label>
                              {reasonField(true, "Alasan Mutasi")}
                              <div className="row-actions">
                                <button type="submit" className="primary">
                                  Kirim Permohonan
                                </button>
                                <button type="reset" className="btn-secondary">
                                  Batal
                                </button>
                              </div>
                            </form>
                          </Dialog>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </RecordTable>
              </div>
            )}
          </section>
        </>
      );
      more ||= roster.length > 20;
    }
  }

  if (tab === "history") {
    const logs = await rows(
      sql`select h.seq,to_char(h.changed at time zone ${e.zone},'DD Mon YYYY HH24:MI:SS') changed,
      h.action,u.name,u.role::text role,h.actor::text actor,h.reason,h.before_value,h.after_value
      from tournament.history h
      left join users u on u.id=h.actor
      where (h.event_id=${e.id} or (${isAdmin} and h.event_id is null))
      and concat_ws(' ',h.action,h.reason,u.name,h.before_value::text,h.after_value::text) ilike ${like}
      order by h.seq desc limit 21 offset ${offset}`,
    );
    content = (
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>Riwayat Audit & Payload JSON</h2>
            <p className="muted text-xs">
              Klik baris untuk melihat nilai JSON sebelum dan sesudah perubahan.
            </p>
          </div>
          <Link className="btn-secondary" href={`/admin/logs?event=${e.id}`}>
            Buka Penjelajah Log Lengkap ›
          </Link>
        </div>
        {logs.length === 0 ? (
          <div className="empty-state">
            Tidak ada catatan audit yang sesuai dengan pencarian.
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)] rounded-lg border border-[var(--color-border)]">
            {paginate(logs).map((l) => (
              <details className="p-3.5" key={String(l.seq)}>
                <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs muted tabular-nums">
                      #{String(l.seq)}
                    </span>
                    <span className="badge badge-neutral">{String(l.action)}</span>
                    <strong>{String(l.name ?? "Sistem")}</strong>
                    {l.role ? (
                      <span className="badge badge-accent">{String(l.role)}</span>
                    ) : null}
                  </span>
                  <span className="text-xs muted tabular-nums">
                    {String(l.changed)}
                  </span>
                </summary>
                <div className="mt-2 space-y-2 text-xs">
                  <p className="muted">
                    Aktor ID: <span className="font-mono">{String(l.actor ?? "—")}</span>
                    {" · "}Alasan: <strong>{String(l.reason || "—")}</strong>
                  </p>
                  <pre className="subpanel max-h-72 overflow-auto font-mono whitespace-pre-wrap break-all text-xs">
                    {JSON.stringify(
                      {
                        sebelum: l.before_value,
                        sesudah: l.after_value,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (tab === "report" || tab === "certificate") {
    const wins = sql`select m.id,m.arena,m.match_number,m.score_summary,m.round_label,s.team,s.code,s.athletes,s.represented from matches m join tournament.published_sides s on s.match_id=m.id and s.entry=case when m.winner_corner='BLUE' then m.blue_entry_id else m.red_entry_id end where m.event_id=${e.id} and m.published`;
    const winners = await rows(
      sql`select * from (${wins}) w where concat_ws(' ',team,code,athletes,arena) ilike ${like} order by arena,match_number limit 21 offset ${offset}`,
    );
    const standings =
      tab === "report"
        ? await rows(
            sql`select team,count(*) total from (${wins}) w group by represented,team order by total desc,team`,
          )
        : [];

    content = (
      <>
        {tab === "report" && p.filter !== "wins" && (
          <section className="panel space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2>Klasemen Kontingen (Berdasarkan Kemenangan Terbit)</h2>
                <p className="muted text-sm">
                  Menggunakan snapshot tim resmi saat hasil diterbitkan — tetap
                  stabil walaupun profil atau afiliasi atlet berubah di kemudian
                  hari.
                </p>
              </div>
              {can("export") && <Print event={e.id} report={tab} />}
            </div>

            {standings.length === 0 ? (
              <div className="empty-state">
                Belum ada hasil pertandingan yang diterbitkan ke klasemen.
              </div>
            ) : (
              <div className="table-wrap">
                <RecordTable>
                  <thead>
                    <tr>
                      <th>Peringkat</th>
                      <th>Kontingen</th>
                      <th>Total Kemenangan Terbit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((s, i) => (
                      <tr key={i}>
                        <td>
                          <strong>#{i + 1}</strong>
                        </td>
                        <td>
                          <strong>{s.team}</strong>
                        </td>
                        <td>{s.total} kemenangan</td>
                      </tr>
                    ))}
                  </tbody>
                </RecordTable>
              </div>
            )}
          </section>
        )}

        <section className="panel space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2>
                {tab === "certificate"
                  ? "Sertifikat Kemenangan Resmi"
                  : "Daftar Kemenangan per Partai Terbit"}
              </h2>
              <p className="muted text-sm">
                Data dibekukan dari peserta dan kontingen saat publikasi
                pertama.
              </p>
            </div>
            {can("export") &&
              (tab === "certificate" || p.filter === "wins") && (
                <Print event={e.id} report={tab} />
              )}
          </div>

          {!winners.length ? (
            <div className="empty-state">
              Belum ada hasil pertandingan terbit yang sesuai dengan pencarian.
            </div>
          ) : tab === "certificate" ? (
            <div className="table-wrap">
              <div className="print:hidden">
                <RecordTable>
                  <thead>
                    <tr>
                      <th>Partai</th>
                      <th>Nama Atlet & Kontingen</th>
                      <th>Kelas & Babak</th>
                      <th>Skor</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginate(winners).map((w) => (
                      <tr key={w.id}>
                        <td>
                          {w.arena}-{w.match_number}
                        </td>
                        <td>
                          <strong>{w.athletes}</strong>
                          <p className="muted">{w.team}</p>
                        </td>
                        <td>
                          {w.code} · {w.round_label}
                        </td>
                        <td>{w.score_summary}</td>
                        <td>
                          <div className="flex flex-wrap gap-2">
                            <a className="btn-secondary" target="_blank" rel="noreferrer" href={`/api/certificates/${w.id}`}>Pratinjau PDF</a>
                            <a className="btn-secondary" href={`/api/certificates/${w.id}?download=1`}>Unduh PDF</a>
                            <a className="btn-secondary" href={`/api/certificates/${w.id}?download=1&background=0`}>Unduh Tanpa Latar</a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </RecordTable>
              </div>
              <div className="hidden print:block">
                {winners.slice(0, 20).map((w) => (
                  <article key={w.id} className="certificate-card space-y-2">
                    <p className="overline">
                      PENGPROV TAEKWONDO INDONESIA JAWA TIMUR
                    </p>
                    <h2 className="text-xl">
                      Sertifikat Kemenangan · {e.name}
                    </h2>
                    <p className="text-lg font-bold mt-2">{w.athletes}</p>
                    <p className="muted">Mewakili Kontingen: {w.team}</p>
                    <p className="text-sm pt-2">
                      Kelas <strong>{w.code}</strong> · Babak{" "}
                      <strong>{w.round_label}</strong> · Arena {w.arena} Partai
                      #{w.match_number} · Skor {w.score_summary}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="table-wrap">
              <RecordTable>
                <thead>
                  <tr>
                    <th>Partai & Arena</th>
                    <th>Kelas & Babak</th>
                    <th>Pemenang</th>
                    <th>Kontingen</th>
                    <th>Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {paginate(winners).map((w) => (
                    <tr key={w.id}>
                      <td>
                        Arena {w.arena} · <strong>#{w.match_number}</strong>
                      </td>
                      <td>
                        <span className="font-mono font-semibold">
                          {w.code}
                        </span>{" "}
                        · {w.round_label}
                      </td>
                      <td>
                        <strong>{w.athletes}</strong>
                      </td>
                      <td>{w.team}</td>
                      <td>{w.score_summary}</td>
                    </tr>
                  ))}
                </tbody>
              </RecordTable>
            </div>
          )}
        </section>
      </>
    );
  }

  const headerMeta = scheduleOnly
    ? {
        overline: "PERTANDINGAN",
        title: "Jadwal Pertandingan",
        desc: `Kelola waktu dan arena pertandingan aktif. Zona waktu: ${e.zone}.`,
      }
    : tab === "report" && p.filter === "wins"
      ? {
          overline: "LAPORAN",
          title: "Laporan Pemenang",
          desc: "Rincian pemenang setiap partai yang telah resmi diterbitkan.",
        }
      : labels[tab];

  const statusOptions =
    tab === "weigh"
      ? ["NOT_CHECKED", "PASSED", "OVERWEIGHT", "UNDERWEIGHT", "DISQUALIFIED"]
      : tab === "match" && !scheduleOnly
        ? ["Draf", "Terbit"]
        : tab === "transfer"
          ? ["PENDING", "APPROVED", "DISPUTED", "REJECTED"]
          : [];

  return (
    <div className="live">
      <div className="controls page-head !mb-0">
        <div>
          <p className="overline">
            {headerMeta.overline} · {e.name}
          </p>
          <h1 className="mt-1">{headerMeta.title}</h1>
          <p className="muted text-sm mt-1">{headerMeta.desc}</p>
        </div>

        <div className="row-actions">
          {tab === "weigh" && (
            <Link
              className="btn-secondary"
              href={"/admin/weigh-in?event=" + e.id}
            >
              ‹ Meja Timbang
            </Link>
          )}
          {scheduleOnly && (
            <Link
              className="btn-secondary"
              href={"/admin/live?tab=match&event=" + e.id}
            >
              Input Hasil Tanding
            </Link>
          )}
          {team && (
            <form className="row-actions">
              {hidden("tab", "transfer")}
              <select aria-label="Pilih Event" name="event" defaultValue={e.id}>
                {events.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-secondary">
                Pilih Event
              </button>
            </form>
          )}
        </div>
      </div>

      {scheduleOnly && !edit && (
        <div className="alert-error" role="status">
          Event terkunci pada H+1. Hanya Admin yang dapat menambah
          atau mengubah jadwal pertandingan.
        </div>
      )}

      {p.error && (
        <div className="alert-error" role="alert">
          {p.error}
        </div>
      )}
      {p.ok && (
        <div className="alert-ok" role="status">
          Perubahan berhasil disimpan dan dicatat dalam riwayat audit.
        </div>
      )}

      <div className="panel !py-3.5 filter-shell !mb-0">
        <form className="tools" action={basePath}>
          {hidden("event", e.id)}
          {!scheduleOnly && hidden("tab", tab)}
          <label>
            Pencarian
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari nama, tim, kelas, atau kode…"
            />
          </label>
          {["match", "arena"].includes(tab) && (
            <label>
              Arena
              <input
                name="filter"
                defaultValue={p.filter}
                placeholder="Semua arena"
              />
            </label>
          )}
          {statusOptions.length > 0 && (
            <label>
              Status
              <select name="status" defaultValue={statusFilter}>
                <option value="">Semua status</option>
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tab === "weigh" && p.draft && hidden("draft", p.draft)}
          {p.filter === "wins" && hidden("filter", "wins")}
          <button type="submit" className="primary">
            Terapkan
          </button>
          {(q || statusFilter || (p.filter && p.filter !== "wins")) && (
            <Link
              className="btn-secondary"
              href={url(tab, 1, {
                q: "",
                status: "",
                filter: p.filter === "wins" ? "wins" : "",
              })}
            >
              Reset
            </Link>
          )}
        </form>

        {(q || statusFilter || (p.filter && p.filter !== "wins")) && (
          <div className="applied-filters">
            <span>Filter aktif:</span>
            {q && (
              <Link className="filter-chip" href={url(tab, 1, { q: "" })}>
                Kata kunci: &ldquo;{q}&rdquo; ×
              </Link>
            )}
            {p.filter && p.filter !== "wins" && (
              <Link className="filter-chip" href={url(tab, 1, { filter: "" })}>
                Arena: {p.filter} ×
              </Link>
            )}
            {statusFilter && (
              <Link className="filter-chip" href={url(tab, 1, { status: "" })}>
                Status: {statusFilter} ×
              </Link>
            )}
          </div>
        )}
      </div>

      {content}

      {(page > 1 || more || shownCount > 0) && (
        <nav className="pager-bar" aria-label="Navigasi halaman">
          <span>
            {shownCount > 0
              ? `Menampilkan ${(page - 1) * 20 + 1}–${(page - 1) * 20 + shownCount} data · Halaman ${page}`
              : `Halaman ${page}`}
          </span>
          <div className="pager-controls">
            {page > 1 && (
              <Link className="btn-secondary" href={url(tab, page - 1)}>
                ‹ Sebelumnya
              </Link>
            )}
            {more && (
              <Link className="btn-secondary" href={url(tab, page + 1)}>
                Berikutnya ›
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
