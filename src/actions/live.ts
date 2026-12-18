"use server";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import {
  allowed,
  canAmend,
  change,
  check,
  validDay,
  vote,
} from "@/lib/tournament";
import { pdfRows, type DrawClass } from "@/lib/draw";
import {
  bobRows,
  columns,
  readRows,
  validate,
  type Entrant,
  type Kind,
  type Row,
  type Slot,
} from "@/lib/imports";

export async function operate(form: FormData) {
  const user = await requireSession();
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const event = get("eventId"),
    action = get("action"),
    reason = get("reason"),
    id = get("id");
  const params = new URLSearchParams({ event, tab: get("tab") });
  const schedulePage = get("workspace") === "schedule" && get("tab") === "match";
  if (schedulePage && action === "reschedule") {
    params.set("q", get("returnQ"));
    params.set("filter", get("returnArena"));
    params.set("page", get("returnPage"));
  }
  try {
    await change(user, form, async (tx) => {
      const query = async <T extends Record<string, unknown>>(
        q: ReturnType<typeof sql>,
      ) => (await tx.execute<T>(q)).rows;
      const [e] = await query<{
        name: string;
        slug: string;
        final_day: string;
        locked: boolean;
        today: string;
        su_transfer_only: boolean;
      }>(sql`
 select name,slug,final_day,coalesce(clock_timestamp()>=tournament.deadline(events),false) locked,
 (now() at time zone 'Asia/Jakarta')::date::text today,su_transfer_only from events where id=${event} for update`);
      check(e, "Event tidak ditemukan.");
      const requireRole = (task: string) =>
        check(allowed(user.role, task), "Akses ditolak.");
      const confirm = () =>
        check(get("confirm") === "yes", "Konfirmasi diperlukan.");
      const audit = async (name: string, data: string) =>
        tx.execute(
          sql`insert into tournament.history(event_id,actor,action,after_value,reason) values(${event},${user.userId},${name},to_jsonb(${data}::text),${reason})`,
        );
      if (action === "request") {
        requireRole("transfer");
        const date = get("effective");
        check(
          validDay(date) && date >= e.today && reason,
          "Isi tanggal efektif mulai hari ini dan alasan.",
        );
        const result =
          await tx.execute(sql`insert into tournament.transfers(person,event_id,origin,destination,effective,reason,requester,su_only)
 select r.person,r.event_id,m.team,d.id,${date},${reason},${user.userId},${e.su_transfer_only}
 from tournament.roster r join lateral (select * from tournament.membership where person=r.person order by since desc limit 1) m on true
 join contingents d on d.id=${get("destination")} and d.event_id=r.event_id and d.status='UNLOCKED'
 where r.athlete_id=${id} and r.event_id=${event} and m.team=${get("origin")} and m.since<${date} and m.since<=${e.today}
 and not exists(select from tournament.transfers x where x.person=r.person and x.status in ('DISPUTED','PENDING'))
 and m.team<>d.id`);
        check(
          result.rowCount,
          "Periksa tim aktif, tujuan, dan tanggal setelah awal keanggotaan.",
        );
        return;
      }
      if (action === "decision") {
        confirm();
        check(reason, "Alasan wajib.");
        const [t] = await query<{
          person: string;
          origin: string;
          destination: string;
          incoming: boolean | null;
          outgoing: boolean | null;
          su_only: boolean;
          status: string;
          effective: string;
        }>(
          sql`select *,effective::text effective from tournament.transfers where id=${id} and event_id=${event} for update`,
        );
        check(
          t && ["PENDING", "DISPUTED"].includes(t.status),
          "Permintaan sudah diputuskan.",
        );
        check(["yes", "no"].includes(get("decision")), "Pilih keputusan.");
        const yes = get("decision") === "yes";
        let status = yes ? "APPROVED" : "REJECTED";
        let { incoming, outgoing } = t;
        if (user.role !== "SUPER_ADMIN") {
          check(
            !t.su_only &&
              allowed(user.role, "vote") &&
              user.contingentId &&
              [t.origin, t.destination].includes(user.contingentId),
            "Bukan pemilik tim.",
          );
          const from = t.origin === user.contingentId;
          status = vote(
            t.status,
            from ? "outgoing" : "incoming",
            from ? outgoing : incoming,
            from ? incoming : outgoing,
            yes,
          ).status;
          if (from) outgoing = yes;
          else incoming = yes;
        }
        if (status === "APPROVED") {
          const added =
            await tx.execute(sql`insert into tournament.membership select ${t.person},${t.destination},${t.effective}
 from contingents d where d.id=${t.destination} and d.status='UNLOCKED' and ${t.effective}>=${e.today}
 and (select team from tournament.membership where person=${t.person} order by since desc limit 1)=${t.origin}`);
          check(
            added.rowCount,
            "Tim atau tanggal sudah berubah. Tolak dan ajukan ulang.",
          );
        }
        await tx.execute(
          sql`update tournament.transfers set incoming=${incoming},outgoing=${outgoing},status=${status} where id=${id}`,
        );
        return;
      }
      check(
        canAmend(e.locked, user.role, reason),
        "Event terkunci. SU wajib mengisi alasan.",
      );
      if (action === "exception") {
        requireRole("approve");
        confirm();
        check(reason, "Alasan perubahan tim wajib.");
        try {
          await tx.execute(
            sql`select tournament.apply_transfer(${id},${event})`,
          );
        } catch {
          throw new Error(
            "Periksa persetujuan, tanggal efektif, kelayakan individu dan hasil yang sudah dicatat. Setelah penutupan atau mulai tanding, hanya SU dapat menyetujui pengecualian.",
          );
        }
        return;
      }
      if (action === "official") {
        requireRole("manage");
        check(
          get("name") && ["Pelatih", "Ofisial"].includes(get("duty")),
          "Nama dan tugas wajib.",
        );
        const inserted = await tx.execute(
          sql`insert into tournament.officials(event_id,team,name,duty) select event_id,id,${get("name")},${get("duty")} from contingents where id=${get("team")} and event_id=${event}`,
        );
        check(inserted.rowCount, "Tim tidak sesuai.");
        return;
      }
      if (action === "score" || action === "publish") {
        requireRole(action === "score" ? "score" : "manage");
        confirm();
        const [game] = await query(
          sql`select *,xmin::text version from matches where id=${id} and event_id=${event} for update`,
        );
        check(
          game &&
            game.blue_entry_id &&
            game.red_entry_id &&
            game.version === get("version"),
          "Hasil berubah. Muat ulang.",
        );
        check(
          !game.winner_corner || reason || action === "publish",
          "Alasan koreksi wajib.",
        );
        if (action === "publish") {
          check(game.winner_corner && !game.published, "Periksa hasil.");
          await tx.execute(
            sql`update matches set published=true where id=${id}`,
          );
          const winner =
            game.winner_corner === "BLUE"
              ? game.blue_entry_id
              : game.red_entry_id;
          await tx.execute(
            sql`update matches set blue_entry_id=case when blue_from=${id} then ${winner} else blue_entry_id end,red_entry_id=case when red_from=${id} then ${winner} else red_entry_id end where blue_from=${id} or red_from=${id}`,
          );
        } else {
          const next = await query(
            sql`select id from matches where (blue_from=${id} or red_from=${id}) and winner_corner is not null`,
          );
          check(
            !next.length,
            "Babak berikut sudah memiliki hasil. Batalkan hasil berikut dahulu.",
          );
          await tx.execute(
            sql`update matches set blue_entry_id=case when blue_from=${id} then null else blue_entry_id end,red_entry_id=case when red_from=${id} then null else red_entry_id end where blue_from=${id} or red_from=${id}`,
          );
          if (get("winner") === "CLEAR") {
            requireRole("manage");
            check(reason, "Alasan wajib.");
            await tx.execute(
              sql`update matches set winner_corner=null,score_summary=null,published=false where id=${id}`,
            );
            return;
          }
          check(
            ["BLUE", "RED"].includes(get("winner")) && get("score"),
            "Pilih pemenang dan isi skor.",
          );
          await tx.execute(
            sql`update matches set winner_corner=${get("winner")},score_summary=${get("score")},published=false where id=${id}`,
          );
        }
        return;
      }
      if (action === "reschedule") {
        requireRole("match");
        check(canAmend(e.locked, user.role, reason), "Event terkunci.");
        const scheduled = get("scheduled"), arena = get("arena");
        check(arena && e.final_day && validDay(scheduled.slice(0, 10)) &&
          /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(scheduled),
          "Periksa arena, waktu, dan hari terakhir event.");
        const [current] = await query<{ valid: boolean }>(sql`
          select ${scheduled}::timestamp::date <= final_day valid from events where id=${event}
        `);
        check(current?.valid, "Jadwal melewati hari terakhir event.");
        const [match] = await query(sql`
          select id,blue_entry_id,red_entry_id from matches
          where event_id=${event} and id=${id} and xmin::text=${get("version")}
            and winner_corner is null and not published for update
        `);
        check(match, "Partai berubah atau sudah memiliki hasil. Muat ulang.");
        const [conflict] = await query(sql`
          select g.id from matches g join matches m on m.id=${id}
          where g.event_id=${event} and g.id<>m.id and (
            (g.scheduled=${scheduled} and (lower(g.arena)=lower(${arena}) or exists (
              select 1 from competition_entry_athletes x join competition_entry_athletes y on y.athlete_id=x.athlete_id
              where x.entry_id in (m.blue_entry_id,m.red_entry_id)
                and y.entry_id in (g.blue_entry_id,g.red_entry_id)
            )))
            or (lower(g.arena)=lower(${arena}) and g.match_number=m.match_number)
            or (g.id in (m.blue_from,m.red_from) and g.scheduled>=${scheduled})
            or (m.id in (g.blue_from,g.red_from) and g.scheduled<=${scheduled})
          ) limit 1
        `);
        check(!conflict, "Jadwal bentrok dengan arena, atlet, nomor partai, atau urutan babak.");
        await tx.execute(sql`update matches set arena=${arena},scheduled=${scheduled} where id=${id}`);
        return;
      }
      if (action === "correct") {
        requireRole("weigh");
        check(
          reason &&
            get("scheduled") &&
            validDay(get("scheduled").slice(0, 10)) &&
            /^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(get("scheduled")) &&
            get("scheduled").slice(0, 10) <= e.final_day,
          "Periksa alasan dan waktu.",
        );
        const result = await tx.execute(
          sql`update weigh_in_logs w set scheduled=${get("scheduled")} from tournament.entrants a where w.id=${id} and w.xmin::text=${get("version")} and w.entry_id=a.entry and a.event_id=${event}`,
        );
        check(
          result.rowCount,
          "Data berubah atau tidak ditemukan. Muat ulang.",
        );
        return;
      }
      check(
        (["preview", "confirm"].includes(action) ||
          (action === "revise" && get("kind") === "weigh")) &&
          e.final_day,
        "Tetapkan hari terakhir di pengaturan event.",
      );
      const kind = get("kind") as Kind;
      check(kind === "match" || kind === "weigh", "Jenis tidak valid.");
      requireRole(kind);
      if (kind === "weigh") requireRole("import");
      let rows: Row[],
        file = "",
        previous;
      if (action === "preview") {
        const upload = form.get("file");
        if (upload instanceof File && upload.size) {
          file = upload.name;
          const bytes = new Uint8Array(await upload.arrayBuffer());
          check(bytes.length <= 5_000_000, "Batas berkas 5 MB.");
          const pdf = kind === "match" && /\.pdf$/i.test(file),
            bob = kind === "weigh" && form.has("bob");
          if (pdf || bob) {
            const classes = await query<DrawClass>(
              sql`select code,age_category category,level division,gender,coalesce(weight_label,'') weight,discipline,team_type team from competition_classes where event_id=${event} and is_active and (${!pdf || !get("code")} or code=${get("code")})`,
            );
            if (pdf) {
              rows = await pdfRows(bytes, Number(get("page")), e, classes);
              file += " p." + get("page");
            } else {
              check(get("slug") === e.slug, "Konfirmasi slug event untuk BOB.");
              rows = bobRows(bytes, e.slug, get("day"), get("time"), classes);
              check(
                rows.length > 0 && rows.length <= 1000,
                "Data Kyorugi Prestasi kosong atau melebihi 1.000 baris.",
              );
            }
          } else
            try {
              rows = readRows(file, bytes, kind);
            } catch (err) {
              throw new Error(
                "Berkas tidak valid. " +
                  (err instanceof Error
                    ? err.message.slice(0, 180)
                    : "Periksa format."),
              );
            }
        } else
          rows = [Object.fromEntries(columns[kind].map((k) => [k, get(k)]))];
      } else {
        if (action === "confirm") confirm();
        const [draft] = await query(
          sql`select * from tournament.drafts where id=${id} and event_id=${event} and actor=${user.userId} and kind=${kind} and confirmed is null and created>now()-interval '1 hour' for update`,
        );
        check(draft, "Pratinjau kedaluwarsa atau sudah disimpan.");
        previous = draft.rows as ReturnType<typeof validate>;
        rows = previous.map((item) => item.row);
        file = String(draft.file);
        if (action === "revise") {
          const index = Number(get("index"));
          check(Number.isInteger(index) && rows[index], "Baris tidak valid.");
          params.set("preview", String(Math.floor(index / 25) + 1));
          if (form.has("omit")) {
            check(rows.length > 1, "Minimal satu baris diperlukan.");
            rows.splice(index, 1);
          } else {
            for (const k of columns.weigh) rows[index][k] = get(k);
            rows[index].review = get("review");
          }
          await tx.execute(sql`delete from tournament.drafts where id=${id}`);
          previous = undefined;
        }
      }
      if (kind === "weigh" && action === "preview")
        rows = rows.map((row, i) => ({
          ...row,
          line: String(i + 2),
          scheduleOnly:
            form.has("scheduleOnly") || form.has("bob") ? "yes" : "no",
        }));
      const entrants =
        kind === "weigh"
          ? await query<Entrant>(sql`select a.entry,a.athlete,a.name,a.team,a.code,a.division,a.category,a.discipline,
      p.gender,c.gender class_gender,c.min_weight_kg min_kg,c.max_weight_kg max_kg,w.scheduled existing_slot
      from tournament.entrants a join athletes p on p.id=a.athlete join competition_classes c on c.id=a.class_id
      left join weigh_in_logs w on w.entry_id=a.entry and w.athlete_id=a.athlete
      where a.event_id=${event} and c.is_active`)
          : await query<Entrant>(
              sql`select entry,athlete,name,team,code,division,category,discipline from tournament.entrants where event_id=${event} and class_id in(select id from competition_classes where is_active) order by entry,athlete`,
            );
      const games = await query<Slot>(
        sql`select arena,match_number number,scheduled,blue_entry_id blue,red_entry_id red,round_label round from matches where event_id=${event}`,
      );
      const weighed = await query<{ entry: string }>(
        sql`select w.entry_id entry from weigh_in_logs w join tournament.entrants a on w.entry_id=a.entry where a.event_id=${event} and (w.measured_weight_kg is not null or w.result<>'NOT_CHECKED' or w.scheduled is null)`,
      );
      const items = validate(
        rows,
        kind,
        e,
        entrants,
        games,
        weighed.map((w) => w.entry),
      );
      if (!previous) {
        await tx.execute(
          sql`delete from tournament.drafts where confirmed is null and created<now()-interval '1 hour'`,
        );
        const [draft] = await query(
          sql`insert into tournament.drafts(event_id,actor,kind,file,rows) values(${event},${user.userId},${kind},${file},${JSON.stringify(items)}::jsonb) returning id`,
        );
        params.set("draft", String(draft.id));
        await audit("PREVIEW", String(draft.id));
        return;
      }
      check(
        items.every(
          (item, i) =>
            !item.errors.length &&
            !previous[i].errors.length &&
            item.blue?.entry === previous[i].blue?.entry &&
            item.blue?.athlete === previous[i].blue?.athlete &&
            item.red?.entry === previous[i].red?.entry,
        ),
        "Konflik atau peserta berubah. Buat pratinjau baru.",
      );
      const links = new Map<string, string>();
      for (const [i, item] of items.entries()) {
        const { row, scheduled, number, blue, red } = item;
        const source =
          (file ? "Impor " + file : "Manual") +
          " · " +
          id +
          " #" +
          (row.line ?? i + 2);
        if (kind === "match") {
          const b = links.get(blue!.entry),
            r = links.get(red!.entry);
          const [game] = await query<{
            id: string;
          }>(sql`insert into matches(event_id,competition_class_id,arena,match_number,round_label,blue_entry_id,red_entry_id,scheduled,source,blue_from,red_from)
 select ${event},id,${row.arena},${number},${row.round},${b ? null : blue!.entry},${r ? null : red!.entry},${scheduled},${source},${b ?? null},${r ?? null} from competition_classes where event_id=${event} and code=${row.class} returning id`);
          if (row.link) links.set("@" + row.link, game.id);
        } else {
          const inserted =
            await tx.execute(sql`insert into weigh_in_logs(entry_id,athlete_id,scheduled,source,measured_weight_kg,checked_by_user_id,checked_at)
 values(${blue!.entry},${blue!.athlete},${scheduled},${source},${row.kg || null},${user.userId},now())
 on conflict(entry_id,athlete_id) do update set measured_weight_kg=excluded.measured_weight_kg,
 source=excluded.source,checked_by_user_id=excluded.checked_by_user_id,checked_at=excluded.checked_at
 where weigh_in_logs.measured_weight_kg is null and weigh_in_logs.result='NOT_CHECKED'
 and weigh_in_logs.scheduled=excluded.scheduled and excluded.measured_weight_kg is not null`);
          check(inserted.rowCount, "Hasil sudah berubah. Pratinjau ulang.");
        }
      }
      await tx.execute(
        sql`update tournament.drafts set confirmed=now() where id=${id}`,
      );
      await audit("CONFIRM", id);
    });
    if (!params.has("draft")) params.set("ok", "1");
    revalidatePath("/admin/live");
    revalidatePath("/admin/schedule");
    revalidatePath("/admin");
    revalidatePath("/admin/weigh-in");
  } catch (err) {
    const message =
      err instanceof Error && !err.cause && !err.message.includes("query")
        ? err.message
        : "Konflik data. Periksa duplikat dan muat ulang.";
    params.set("error", message.slice(0, 240));
  }
  redirect((schedulePage ? "/admin/schedule?" : "/admin/live?") + params);
}

export async function authorizePrint(event: string, report: string) {
  const user = await requireSession();
  check(
    allowed(user.role, "export") && ["report", "certificate"].includes(report),
    "Ekspor tidak diizinkan.",
  );
  await db.execute(
    sql`insert into tournament.history(event_id,actor,action) select id,${user.userId},${"PRINT " + report} from events where id=${event}`,
  );
}
