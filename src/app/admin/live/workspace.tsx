import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession, requireStaffSession } from "@/lib/auth";
import { allowed } from "@/lib/tournament";
import { columns, type Kind, type validate } from "@/lib/imports";
import { operate } from "@/actions/live";
import { ArenaRefresh, Print } from "./tools";
import "./live.css";

const rows = async <T extends Record<string, unknown> = Record<string, string>>(
  q: ReturnType<typeof sql>,
) => (await db.execute<T>(q)).rows;
const hidden = (name: string, value: string) => (
  <input type="hidden" name={name} value={value} />
);
const reason = (required = true) => (
  <label>
    Alasan
    <input required={required} name="reason" />
  </label>
);
const confirmBox = (
  <label>
    <input required type="checkbox" name="confirm" value="yes" /> Saya
    konfirmasi
  </label>
);
const labels: Record<string, string> = {
  match: "Hasil Pertandingan",
  weigh: "Impor & jadwal timbang",
  transfer: "Mutasi",
  official: "Pelatih & ofisial",
  arena: "Arena",
  report: "Klasemen & laporan",
  certificate: "Sertifikat",
  history: "Riwayat",
};
export default async function Live({
  searchParams,
  scheduleOnly = false,
}: {
  searchParams: Promise<Record<string, string>>;
  scheduleOnly?: boolean;
}) {
  const p = await searchParams,
    user = scheduleOnly ? await requireStaffSession() : await requireSession();
  const team = user.role === "KONTINGEN",
    su = user.role === "SUPER_ADMIN";
  const can = (task: string) => allowed(user.role, task);
  const events =
    await rows(sql`select id,name,slug,zone,final_day,cutoff,registration_open,su_transfer_only,allow_exceptions,tournament.started(events) started,case when now()>=tournament.deadline(events) then 'locked' else 'open' end state
 from events where not ${team} or id in(select event_id from tournament.transfers where origin=${user.contingentId ?? null} or destination=${user.contingentId ?? null})
 or id in(select event_id from contingents where owner_user_id=${user.userId}) order by created_at desc,id`);
  const e = events.find((x) => x.id === p.event) ?? events[0];
  if (!e)
    return (
      <section className="panel space-y-2">
        {scheduleOnly && <h1>Jadwal Tanding</h1>}
        <p>Belum ada event.{" "}
          {can("manage") && <Link className="accent" href="/admin/setup">Buat event</Link>}
        </p>
      </section>
    );
  const tabs = team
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
  const tab = scheduleOnly ? "match" : tabs.includes(p.tab) ? p.tab : tabs[0],
    locked = e.state === "locked",
    edit = !locked || su;
  const page = Math.min(100000, Math.max(1, parseInt(p.page) || 1)),
    offset = (page - 1) * 20,
    q = p.q?.trim() ?? "",
    like = "%" + q + "%";
  const url = (t: string, n = 1) =>
    "?" +
    new URLSearchParams({
      event: e.id,
      tab: t,
      ...(t === tab ? { q, page: String(n), filter: p.filter ?? "" } : {}),
    });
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
  function paginate<T>(values: T[]) {
    more = values.length > 20;
    return values.slice(0, 20);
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
    const firstRow = (previewPage - 1) * 25;
    const data =
      kind === "weigh"
        ? await rows(
            sql`select w.id,w.xmin::text version,u.name operator,w.checked_at::text recorded,a.name,a.team,a.code,w.scheduled,w.source,w.measured_weight_kg kg,w.result from weigh_in_logs w left join users u on u.id=w.checked_by_user_id join tournament.entrants a on a.entry=w.entry_id and a.athlete=w.athlete_id where a.event_id=${e.id} and concat_ws(' ',a.name,a.team,a.code) ilike ${like} order by w.scheduled,w.id limit 21 offset ${offset}`,
          )
        : await rows(sql`select m.id,m.xmin::text version,m.arena,m.match_number,m.round_label,m.scheduled,m.source,c.code,
 coalesce(pb.athletes,b.athletes) blue,coalesce(pb.team,b.team) bt,coalesce(pr.athletes,r.athletes) red,coalesce(pr.team,r.team) rt,case when m.published then 'Terbit' else 'Draf' end state,
 case when not ${scheduleOnly} and (m.published or ${tab === "match"}) then m.score_summary end score,
 case when not ${scheduleOnly} and (m.published or ${tab === "match"}) then m.winner_corner end winner,
 case when m.winner_corner is null and not m.published then 'yes' else 'no' end as reschedulable
 from matches m join competition_classes c on c.id=m.competition_class_id left join tournament.sides b on b.entry=m.blue_entry_id left join tournament.sides r on r.entry=m.red_entry_id left join tournament.published_sides pb on m.published and pb.match_id=m.id and pb.entry=m.blue_entry_id left join tournament.published_sides pr on m.published and pr.match_id=m.id and pr.entry=m.red_entry_id
 where m.event_id=${e.id} and concat_ws(' ',m.arena,m.match_number,c.code,b.athletes,r.athletes,b.team,r.team) ilike ${like}
 and (${!p.filter} or m.arena=${p.filter ?? ""}) order by m.scheduled,m.match_number,m.id limit 21 offset ${offset}`);
    content = (
      <>
        {tab === "arena" ? (
          <ArenaRefresh />
        ) : (
          edit && (kind === "weigh" || scheduleOnly || !!p.draft) && (
            <>
              <details className="panel" open={kind === "weigh" || !!p.error}>
                <summary className="min-h-11 py-2">
                  {kind === "match" ? "Tambah atau impor jadwal tanding" : "Impor data timbang"}
                </summary>
                <small>
                  CSV, TSV, XLSX (lembar pertama), DOCX (satu tabel) · 2 MB ·
                  1.000 baris. Gunakan teks untuk tanggal dan jam.{" "}
                  <a
                    className="text-blue-700 underline"
                    download={kind + ".csv"}
                    href={
                      "data:text/csv;charset=utf-8," +
                      encodeURIComponent(keys.join(",") + "\n")
                    }
                  >
                    Unduh templat
                  </a>
                </small>
                <small>
                  Event {e.slug} · division = PRESTASI / PEMULA · category =
                  kategori usia · class = kode kelas. Gunakan nama lengkap atau
                  ID atlet dan nama tim sesuai pendaftaran lunas.{" "}
                  {kind === "match"
                    ? "Jam kosong dimulai 08:00 dengan interval 10 menit. Nomor kosong mengikuti urutan baris."
                    : "Isi kg untuk hasil timbang. ID atlet diprioritaskan. Gunakan M atau F untuk gender."}
                </small>
                <form action={operate}>
                  {fields("preview")}
                  {hidden("kind", kind)}
                  {kind === "weigh" && (
                    <label>
                      <input type="checkbox" name="scheduleOnly" /> Hanya jadwal
                      tanpa berat
                    </label>
                  )}
                  <input
                    aria-label="Berkas impor"
                    name="file"
                    type="file"
                    accept={
                      kind === "match"
                        ? ".csv,.tsv,.xlsx,.docx,.pdf"
                        : ".csv,.tsv,.xlsx,.docx"
                    }
                    required
                  />
                  {kind === "match" ? (
                    <>
                      <label>
                        Halaman PDF (maks. 5 MB)
                        <input
                          type="number"
                          name="page"
                          min="1"
                          defaultValue="1"
                        />
                      </label>
                      <label>
                        Kode kelas PDF bila ambigu
                        <input name="code" />
                      </label>
                    </>
                  ) : (
                    <details>
                      <summary>BOB 2026 · lembar prestasi</summary>
                      <label>
                        <input name="bob" type="checkbox" /> Impor Kyorugi
                        Prestasi (maks. 5 MB)
                      </label>
                      <label>
                        Konfirmasi slug event
                        <input name="slug" />
                      </label>
                      <label>
                        Hari timbang
                        <input type="date" name="day" />
                      </label>
                      <label>
                        Jam
                        <input type="time" name="time" />
                      </label>
                    </details>
                  )}
                  {locked && reason()}
                  <button>Pratinjau berkas</button>
                </form>
                <details className="mt-4">
                  <summary>Input manual</summary>
                  <form action={operate}>
                    {fields("preview")}
                    {hidden("kind", kind)}
                    {kind === "weigh" && (
                      <label>
                        <input type="checkbox" name="scheduleOnly" /> Hanya
                        jadwal
                      </label>
                    )}
                    {keys.map((k) => (
                      <label key={k}>
                        {k}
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
                          required={
                            !["kg", "athleteId", "gender", "athlete"].includes(
                              k,
                            )
                          }
                        />
                      </label>
                    ))}
                    {locked && reason()}
                    <button>Pratinjau</button>
                  </form>
                </details>
              </details>
              {p.draft && !draft && (
                <p role="alert">
                  Draf kedaluwarsa atau sudah disimpan. Unggah ulang bila perlu.
                </p>
              )}
              {draft && kind === "weigh" && (
                <section>
                  <h2>Pratinjau · {draft.file || "Manual"}</h2>
                  <p>
                    {draft.rows.length} baris ·{" "}
                    {draft.rows.filter((d) => d.errors.length).length} perlu
                    diperiksa
                  </p>
                  <div className="scroll preview">
                    <table>
                      <thead>
                        <tr>
                          <th>Baris</th>
                          <th>Atlet / tim</th>
                          <th>Kelas</th>
                          <th>Waktu</th>
                          <th>kg</th>
                          <th>Validasi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {draft.rows
                          .slice(firstRow, firstRow + 25)
                          .map((d, i) => (
                            <tr key={i}>
                              <td>{d.row.line || i + 2}</td>
                              <td>
                                {d.blue?.name || d.row.athlete || "—"} ·{" "}
                                {d.row.team}
                              </td>
                              <td>{d.row.class}</td>
                              <td>{d.scheduled.replace("T", " ")}</td>
                              <td>{d.row.kg || "—"}</td>
                              <td>
                                <details>
                                  <summary
                                    className={
                                      d.errors.length
                                        ? "text-red-700"
                                        : "accent"
                                    }
                                  >
                                    {d.errors.length
                                      ? d.errors.join(" · ")
                                      : "Valid · Ubah"}
                                  </summary>
                                  <form
                                    action={operate}
                                    className="my-3 max-w-lg"
                                  >
                                    {fields("revise", p.draft)}
                                    {hidden("kind", kind)}
                                    {hidden("index", String(firstRow + i))}
                                    {keys.map((k) => (
                                      <label key={k}>
                                        {k}
                                        <input
                                          name={k}
                                          defaultValue={d.row[k] ?? ""}
                                        />
                                      </label>
                                    ))}
                                    {d.errors.some((v) =>
                                      v.includes("batas kelas"),
                                    ) && (
                                      <label>
                                        <input
                                          type="checkbox"
                                          name="review"
                                          value="yes"
                                        />{" "}
                                        Berat aktual telah diperiksa
                                      </label>
                                    )}
                                    {locked && reason()}
                                    <button>Periksa ulang</button>
                                    <button type="reset">Batal</button>
                                    {draft.rows.length > 1 && (
                                      <button
                                        className="danger"
                                        name="omit"
                                        value="yes"
                                      >
                                        Keluarkan dari draf
                                      </button>
                                    )}
                                  </form>
                                </details>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                  {draft.rows.length > 25 && (
                    <nav>
                      {previewPage > 1 && (
                        <Link
                          href={
                            url(tab) +
                            "&draft=" +
                            p.draft +
                            "&preview=" +
                            (previewPage - 1)
                          }
                        >
                          Sebelumnya
                        </Link>
                      )}
                      Halaman {previewPage} /{" "}
                      {Math.ceil(draft.rows.length / 25)}
                      {firstRow + 25 < draft.rows.length && (
                        <Link
                          href={
                            url(tab) +
                            "&draft=" +
                            p.draft +
                            "&preview=" +
                            (previewPage + 1)
                          }
                        >
                          Berikutnya
                        </Link>
                      )}
                    </nav>
                  )}
                  {draft.rows.some((d) => d.errors.length) ? (
                    <p role="alert">
                      Buka pesan validasi untuk memperbaiki baris.
                    </p>
                  ) : (
                    <form className="mt-3" action={operate}>
                      {fields("confirm", p.draft)}
                      {hidden("kind", kind)}
                      {locked && reason()}
                      {confirmBox}
                      <button>Simpan {draft.rows.length} baris</button>
                    </form>
                  )}
                  <Link className="accent" href={url("weigh")}>
                    Batalkan impor
                  </Link>
                </section>
              )}
              {draft && kind !== "weigh" && (
                <section>
                  <h2>
                    Pratinjau · {draft.file || "Manual"} · {draft.rows.length}{" "}
                    baris
                  </h2>
                  <div className="overflow-auto max-h-96">
                    <table>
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
                            <td>{i + 2}</td>
                            <td className="text-red-700">
                              {d.errors.join(" · ") || "✓"}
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
                    </table>
                  </div>
                  {draft.rows.some((d) => d.errors.length) ? (
                    <p role="alert">
                      Perbaiki semua kesalahan lalu unggah ulang.
                    </p>
                  ) : (
                    <form className="mt-3" action={operate}>
                      {fields("confirm", p.draft)}
                      {hidden("kind", kind)}
                      {locked && reason()}
                      {confirmBox}
                      <button>Simpan {draft.rows.length} baris</button>
                    </form>
                  )}
                </section>
              )}
            </>
          )
        )}
        {tab === "match" && data.length === 0 && (
          <p className="panel muted">
            {q || p.filter ? "Tidak ada pertandingan yang sesuai dengan filter." : "Belum ada jadwal tanding untuk event ini."}
          </p>
        )}
        {paginate(data).map((g) =>
          kind === "weigh" ? (
            <article key={g.id}>
              <h2>
                {g.name} · {g.team}
              </h2>
              <p>
                {g.code} · {g.scheduled} · {g.kg ?? "—"} kg · {g.result}
              </p>
              <small>
                {g.source} · {g.operator} · {g.recorded}
              </small>
              {edit && (
                <form action={operate}>
                  {fields("correct", g.id)}
                  {hidden("version", g.version)}
                  <label>
                    Jadwal
                    <input
                      type="datetime-local"
                      name="scheduled"
                      defaultValue={g.scheduled ?? ""}
                      required
                    />
                  </label>
                  {reason()}
                  <button>Koreksi jadwal</button>
                </form>
              )}
            </article>
          ) : scheduleOnly ? (
            <article key={g.id} className="space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <h2>Partai #{g.match_number} · Arena {g.arena}</h2>
                <p className="font-semibold">{g.scheduled?.replace("T", " ") ?? "Belum dijadwalkan"}</p>
              </div>
              <p className="muted">{g.code} · {g.round_label}</p>
              <p>Biru: {g.blue || "—"} · Merah: {g.red || "—"}</p>
              {edit && g.reschedulable === "yes" ? (
                <details>
                  <summary className="min-h-11 py-3">Ubah jadwal</summary>
                  <form action={operate}>
                    {fields("reschedule", g.id)}
                    {hidden("version", g.version)}
                    {hidden("returnQ", q)}
                    {hidden("returnArena", p.filter ?? "")}
                    {hidden("returnPage", String(page))}
                    <label>Arena<input name="arena" defaultValue={g.arena} required /></label>
                    <label>Waktu tanding<input name="scheduled" type="datetime-local" defaultValue={g.scheduled ?? ""} required /></label>
                    {locked && reason()}
                    <button>Simpan jadwal</button>
                  </form>
                </details>
              ) : g.reschedulable === "no" && <p className="muted text-sm">Jadwal tidak dapat diubah setelah hasil dicatat.</p>}
            </article>
          ) : (
            <article key={g.id} className={tab === "arena" ? "arena" : ""}>
              <p>
                {g.scheduled?.replace("T", " ")} · Arena {g.arena} · #
                {g.match_number} · {g.code} · {g.round_label}
              </p>
              <div className="grid gap-2 my-3 sm:grid-cols-2">
                {[
                  ["BLUE", g.blue, g.bt],
                  ["RED", g.red, g.rt],
                ].map(([side, name, t]) => (
                  <div
                    key={side}
                    className={
                      "rounded-lg p-4 text-white " +
                      (side === "BLUE" ? "bg-blue-700" : "bg-red-700")
                    }
                  >
                    <strong>{name ?? "Menunggu pemenang"}</strong> · {t}
                    {g.winner === side && " · Menang"}
                  </div>
                ))}
              </div>
              <strong>{g.score ?? "Menunggu hasil"}</strong>
              {tab === "match" && (
                <>
                  <small>
                    {g.state} · {g.source ?? "Manual"}
                  </small>
                  {edit && g.blue && g.red && (
                    <details>
                      <summary>Catat atau koreksi hasil</summary>
                      <form action={operate}>
                        {fields("score", g.id)}
                        {hidden("version", g.version)}
                        <label>
                          Pemenang
                          <select name="winner" required defaultValue="">
                            <option value="">Pilih</option>
                            <option value="BLUE">Biru</option>
                            <option value="RED">Merah</option>
                            {can("manage") && g.winner && (
                              <option value="CLEAR">Batalkan hasil</option>
                            )}
                          </select>
                        </label>
                        <label>
                          Skor
                          <input name="score" required />
                        </label>
                        {(locked || g.winner) && reason()}
                        {confirmBox}
                        <button>Simpan draf</button>
                      </form>
                    </details>
                  )}
                  {edit && can("manage") && g.winner && g.state === "Draf" && (
                    <form action={operate}>
                      {fields("publish", g.id)}
                      {hidden("version", g.version)}
                      {locked && reason()}
                      {confirmBox}
                      <button>Terbitkan hasil</button>
                    </form>
                  )}
                </>
              )}
            </article>
          ),
        )}
        {!data.length && <section>Belum ada jadwal yang sesuai.</section>}
      </>
    );
  }
  if (tab === "transfer" || tab === "official") {
    const teams = team
      ? []
      : await rows(
          sql`select id,name from contingents where event_id=${e.id} and status='UNLOCKED' order by name`,
        );
    const selectTeam = (name: string) => (
      <label>
        Tim {name === "destination" ? "tujuan" : ""}
        <select name={name} required defaultValue="">
          <option value="">Pilih tim</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
    );
    if (tab === "official") {
      const staff = await rows(
        sql`select o.id,o.name,o.duty,c.name team from tournament.officials o join contingents c on c.id=o.team where o.event_id=${e.id} and concat_ws(' ',o.name,c.name,o.duty) ilike ${like} order by o.name,o.id limit 21 offset ${offset}`,
      );
      content = (
        <>
          {edit && (
            <section>
              <form action={operate}>
                {fields("official")}
                {selectTeam("team")}
                <label>
                  Nama
                  <input required name="name" />
                </label>
                <label>
                  Tugas
                  <select name="duty">
                    <option>Pelatih</option>
                    <option>Ofisial</option>
                  </select>
                </label>
                {locked && reason()}
                <button>Tambah</button>
              </form>
            </section>
          )}
          {paginate(staff).map((s) => (
            <article key={s.id}>
              {s.name} · {s.duty} · {s.team}
            </article>
          ))}
        </>
      );
    } else {
      const transfers =
        await rows(sql`select t.id,t.su_only,t.origin origin_id,t.destination destination_id,t.status,t.reason,t.effective::text,a.full_name name,(select name from users where id=t.requester) requester,f.name origin,d.name destination,t.incoming,t.outgoing
 from tournament.transfers t join tournament.roster r on t.person=r.person and r.event_id=t.event_id join athletes a on a.id=r.athlete_id join contingents f on f.id=t.origin join contingents d on d.id=t.destination
 where t.event_id=${e.id} and (${!team} or ${user.contingentId ?? null} in(t.origin,t.destination)) and concat_ws(' ',a.full_name,f.name,d.name,t.status) ilike ${like} order by t.effective desc,t.id limit 21 offset ${offset}`);
      const roster = team
        ? []
        : await rows(sql`select a.id,a.full_name name,m.team,c.name origin,t.name represented from tournament.roster r join athletes a on a.id=r.athlete_id
 join lateral(select team from tournament.membership where person=r.person and since<=(now() at time zone 'Asia/Jakarta')::date order by since desc limit 1)m on true
 join contingents c on c.id=m.team join contingents t on t.id=r.represented where r.event_id=${e.id} and concat_ws(' ',a.full_name,c.name) ilike ${like} order by a.full_name,a.id limit 21 offset ${offset}`);
      content = (
        <>
          <section>
            <h2>Persetujuan mutasi</h2>
            <small>
              {e.su_transfer_only
                ? "Hanya SU dapat menyetujui permintaan baru."
                : "Kedua tim harus setuju. SU dapat memutuskan bila ada sengketa atau tim tidak merespons."}{" "}
              Mutasi tidak mengubah tim yang diwakili pada event.
            </small>
            {!transfers.length && <p>Tidak ada permintaan.</p>}
            {paginate(transfers).map((t) => (
              <article key={t.id}>
                <strong>
                  {t.name} · {t.origin} ke {t.destination}
                </strong>
                <p>
                  {t.requester} · {t.effective} · {t.reason} · {t.status}
                </p>
                <small>
                  {t.su_only ? "Persetujuan SU · " : ""}Asal{" "}
                  {t.outgoing == null
                    ? "menunggu"
                    : t.outgoing
                      ? "setuju"
                      : "menolak"}{" "}
                  · Tujuan{" "}
                  {t.incoming == null
                    ? "menunggu"
                    : t.incoming
                      ? "setuju"
                      : "menolak"}
                </small>
                {((su && ["PENDING", "DISPUTED"].includes(t.status)) ||
                  (team &&
                    !t.su_only &&
                    t.status === "PENDING" &&
                    (user.contingentId === t.origin_id
                      ? t.outgoing
                      : t.incoming) == null)) && (
                  <form action={operate}>
                    {fields("decision", t.id)}
                    {reason()}
                    {confirmBox}
                    <button name="decision" value="yes">
                      Setujui
                    </button>
                    <button name="decision" value="no">
                      Tolak
                    </button>
                  </form>
                )}
                {can("approve") &&
                  edit &&
                  ((e.registration_open && !e.started) ||
                    (su && e.allow_exceptions)) &&
                  t.status === "APPROVED" && (
                    <details>
                      <summary>Terapkan ke pendaftaran event ini</summary>
                      <form action={operate}>
                        {fields("exception", t.id)}
                        {reason()}
                        {confirmBox}
                        <button>Ubah tim yang diwakili</button>
                      </form>
                    </details>
                  )}
              </article>
            ))}
          </section>
          {!team && (
            <section>
              <h2>Ajukan mutasi</h2>
              {roster.slice(0, 20).map((a) => (
                <details key={a.id} className="py-2">
                  <summary>
                    {a.name} · {a.origin}
                  </summary>
                  <small>Tim event · {a.represented}</small>
                  <form action={operate}>
                    {fields("request", a.id)}
                    {hidden("origin", a.team)}
                    {selectTeam("destination")}
                    <label>
                      Berlaku sejak (WIB)
                      <input type="date" required name="effective" />
                    </label>
                    {reason()}
                    <button>Ajukan</button>
                  </form>
                </details>
              ))}
            </section>
          )}
        </>
      );
      more ||= roster.length > 20;
    }
  }
  if (tab === "history") {
    const logs = await rows(
      sql`select h.seq,h.changed::text,h.action,u.name,h.actor,h.reason,h.before_value,h.after_value from tournament.history h left join users u on u.id=h.actor where (h.event_id=${e.id} or (${su} and h.event_id is null)) and concat_ws(' ',h.action,h.reason,u.name,h.after_value::text) ilike ${like} order by h.seq desc limit 21 offset ${offset}`,
    );
    content = (
      <section>
        {paginate(logs).map((l) => (
          <details className="border-b py-3" key={l.seq}>
            <summary>
              {l.action} · {l.name ?? "Sistem"}
            </summary>
            <small>
              {l.changed} · {l.actor} · {l.reason}
            </small>
            <pre className="whitespace-pre-wrap break-all text-xs">
              {JSON.stringify(
                { sebelum: l.before_value, sesudah: l.after_value },
                null,
                2,
              )}
            </pre>
          </details>
        ))}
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
        <div className="line">
          <h2>Hasil terbit</h2>
          {can("export") && <Print event={e.id} report={tab} />}
        </div>
        {tab === "report" && p.filter !== "wins" && (
          <section>
            <h2>Klasemen berdasarkan kemenangan</h2>
            {standings.map((s, i) => (
              <p className="border-b py-2" key={i}>
                {i + 1}. {s.team} · {s.total} kemenangan
              </p>
            ))}
          </section>
        )}
        {!winners.length && (
          <section>Belum ada hasil terbit yang sesuai.</section>
        )}
        {paginate(winners).map((w) => (
          <article
            key={w.id}
            className={tab === "certificate" ? "text-center" : " "}
          >
            {tab === "certificate" && (
              <>
                <p>Pengprov Taekwondo Indonesia Jawa Timur</p>
                <h2>Sertifikat Kemenangan · {e.name}</h2>
              </>
            )}
            <strong>
              {w.athletes} · {w.team}
            </strong>
            <p>
              {w.code} · {w.round_label} · Arena {w.arena} #{w.match_number} ·{" "}
              {w.score_summary}
            </p>
          </article>
        ))}
      </>
    );
  }
  return (
    <div className="live">
      <div className="controls flex flex-wrap items-center justify-between gap-3">
        <h1>
          {scheduleOnly ? "Jadwal Tanding" : tab === "report" && p.filter === "wins"
            ? "Laporan kemenangan"
            : labels[tab]}
        </h1>
        {tab === "weigh" && (
          <Link className="accent" href={"/admin/weigh-in?event=" + e.id}>
            Meja timbang
          </Link>
        )}
        {team && (
          <>
            <form>
              {hidden("tab", "transfer")}
              <select aria-label="Event" name="event" defaultValue={e.id}>
                {events.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button>Buka</button>
            </form>
          </>
        )}
      </div>
      {scheduleOnly && <p className="muted">Atur waktu dan arena pertandingan. Zona waktu: {e.zone}.</p>}
      {scheduleOnly && !edit && <p>Event terkunci. Hanya Super Admin dapat mengubah jadwal.</p>}
      {p.error && (
        <p className="text-red-800" role="alert">
          {p.error}
        </p>
      )}
      {p.ok && (
        <p role="status" className="text-green-800">
          Tersimpan.
        </p>
      )}
      <form>
        {hidden("event", e.id)}
        {hidden("tab", tab)}
        <label>
          Cari
          <input name="q" defaultValue={q} />
        </label>
        {["match", "arena"].includes(tab) && (
          <label>
            Arena
            <input name="filter" defaultValue={p.filter} />
          </label>
        )}
        {tab === "weigh" && p.draft && hidden("draft", p.draft)}
        {p.filter === "wins" && hidden("filter", "wins")}
        <button>Terapkan</button>
        {(q || (p.filter && p.filter !== "wins")) && (
          <Link className="accent" href={"?event=" + e.id + "&tab=" + tab}>
            Hapus filter · {q} {p.filter}
          </Link>
        )}
      </form>
      {content}
      <nav>
        {page > 1 && <Link href={url(tab, page - 1)}>Sebelumnya</Link>}
        <span>Halaman {page}</span>
        {more && <Link href={url(tab, page + 1)}>Berikutnya</Link>}
      </nav>
    </div>
  );
}
