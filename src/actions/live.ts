"use server";
import { OFFICIAL_DUTIES } from "@/lib/officials";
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
  userError,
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
  const workspace = get("workspace");
  const schedulePage = workspace === "schedule" && get("tab") === "match";
  const weighInPage = workspace === "weigh-in" && get("tab") === "weigh";
  const resultsPage = workspace === "results";
  if (resultsPage && ["publish-class", "unlock-class"].includes(action)) params.set("view", "class-winners");
  if (weighInPage || resultsPage) {
    params.delete("tab");
  }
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
        past_deadline: boolean;
        today: string;
        transfer_policy: string;
      }>(sql`
 select name,slug,final_day,
 tournament.is_locked(events) locked,
 coalesce(clock_timestamp()>=tournament.deadline(events),false) past_deadline,
 (now() at time zone 'Asia/Jakarta')::date::text today,
 transfer_policy from events where id=${event} for update`);
      check(e, "Event tidak ditemukan.");
      const requireRole = (task: string) =>
        check(allowed(user.role, task), "Akses ditolak.");
      const confirm = () =>
        check(get("confirm") === "yes", "Konfirmasi diperlukan.");
      const audit = async (name: string, data: unknown) =>
        tx.execute(
          sql`insert into tournament.history(event_id,actor,impersonator,action,after_value,reason) values(${event},${user.userId},${user.impersonatorId ?? null},${name},${JSON.stringify(data)}::jsonb,${reason})`,
        );
      if (action === "unlock" || action === "relock") {
        requireRole("override");
        confirm();
        check(reason, "Alasan override Admin wajib diisi.");
        if (action === "unlock") {
          const hours = Math.min(72, Math.max(1, Number(get("hours")) || 2));
          await tx.execute(
            sql`update events set unlocked_until = clock_timestamp() + (${hours} * interval '1 hour') where id=${event}`,
          );
          await audit("LOCK OVERRIDE (UNLOCK)", { hours });
        } else {
          await tx.execute(
            sql`update events set unlocked_until = null where id=${event}`,
          );
          await audit("LOCK OVERRIDE (RELOCK)", { relocked: true });
        }
        return;
      }
      if (action === "request") {
        const isOwnTeamRequest =
          user.role === "KONTINGEN" &&
          !!user.contingentId &&
          user.contingentId === get("origin");
        if (!isOwnTeamRequest) requireRole("transfer");
        const date = get("effective");
        check(
          validDay(date) && date >= e.today && reason,
          "Isi tanggal efektif mulai hari ini dan alasan.",
        );
        const policy = "ORGANIZER";
        const result =
          await tx.execute(sql`insert into tournament.transfers(person,event_id,origin,destination,effective,reason,requester,policy)
 select r.person,r.event_id,m.team,d.id,${date},${reason},${user.userId},${policy}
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
      if (action === "transfer-review" || action === "transfer-cancel") {
        const [transfer] = await query<{ requester: string; destination: string }>(
          sql`select requester,destination from tournament.transfers
            where id=${id} and event_id=${event} and status='PENDING' for update`,
        );
        check(transfer, "Permohonan tidak lagi menunggu keputusan.");
        if (action === "transfer-review") {
          requireRole("approve");
          const updated = await tx.execute(sql`update tournament.transfers
            set review_requested=true,updated_at=now() where id=${id} and not review_requested`);
          check(updated.rowCount, "Tinjauan sudah diminta.");
          await tx.execute(sql`insert into notifications(recipient_user_id,event_id,category,title_id,title_en,body_id,body_en,href)
            select owner_user_id,${event},'TRANSFER','Tinjau mutasi atlet','Review athlete transfer',
            'Admin meminta tanggapan dari tim Anda.','An administrator requested your team’s review.','/dashboard/athletes?tab=transfer&event=' || ${event}
            from contingents where id=${transfer.destination}`);
        } else {
          check(user.role === "KONTINGEN" && user.userId === transfer.requester, "Hanya pengaju yang dapat membatalkan.");
          await tx.execute(sql`update tournament.transfers set status='CANCELLED',updated_at=now() where id=${id}`);
          await tx.execute(sql`insert into notifications(recipient_role,event_id,category,title_id,title_en,body_id,body_en,href)
            values('ADMIN',${event},'TRANSFER','Mutasi dibatalkan','Transfer cancelled',
            'Pengaju membatalkan permohonan mutasi.','The requester cancelled the transfer.','/admin/athletes?tab=transfer&event=' || ${event})`);
        }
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
          policy: string;
          review_requested: boolean;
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
        const policy = t.policy;
        let status = yes ? "APPROVED" : "REJECTED";
        let { incoming, outgoing } = t;
        if (user.role === "ADMIN") {
          // Admin can resolve any PENDING or DISPUTED transfer under all policies
        } else if (user.role === "KONTINGEN" && policy === "ORGANIZER" &&
          t.status === "PENDING" && t.review_requested && user.contingentId === t.destination && incoming === null) {
          incoming = yes;
          status = "PENDING";
          await tx.execute(sql`insert into notifications(recipient_role,event_id,category,title_id,title_en,body_id,body_en,href)
            values('ADMIN',${event},'TRANSFER','Tinjauan mutasi diterima','Transfer review received',
            'Tim tujuan mengirim tanggapan.','The receiving team submitted a response.','/admin/athletes?tab=transfer&event=' || ${event})`);
        } else {
          check(
            policy === "BOTH_TEAMS" &&
              allowed(user.role, "vote") &&
              user.contingentId &&
              [t.origin, t.destination].includes(user.contingentId),
            "Bukan pemilik tim yang berwenang menyetujui mutasi ini.",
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
 from contingents d where d.id=${t.destination} and d.status='UNLOCKED'
 and (select team from tournament.membership where person=${t.person} order by since desc limit 1)=${t.origin}
 and ${t.effective}::date > (select since from tournament.membership where person=${t.person} order by since desc limit 1)`);
          check(
            added.rowCount,
            "Tim aktif atau tanggal keanggotaan sudah berubah. Tolak dan ajukan ulang.",
          );
        }
        await tx.execute(
          sql`update tournament.transfers set incoming=${incoming},outgoing=${outgoing},status=${status} where id=${id}`,
        );
        if (status === "APPROVED" || status === "REJECTED") {
          await tx.execute(sql`insert into notifications(recipient_user_id,event_id,category,title_id,title_en,body_id,body_en,href)
            select distinct owner_user_id,${event},'TRANSFER','Keputusan mutasi','Transfer decision',
            ${status === "APPROVED" ? "Mutasi disetujui." : "Mutasi ditolak."},
            ${status === "APPROVED" ? "The transfer was approved." : "The transfer was rejected."},
            '/dashboard/athletes?tab=transfer&event=' || ${event}
            from contingents where id in (${t.origin},${t.destination})`);
        }
        return;
      }
      check(
        canAmend(e.locked, user.role, reason),
        "Event terkunci. Admin wajib mengisi alasan.",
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
            "Periksa persetujuan, tanggal efektif, kelayakan individu dan hasil yang sudah dicatat. Setelah penutupan atau mulai tanding, hanya Admin dengan izin pengecualian event yang dapat menyetujui.",
          );
        }
        return;
      }
      if (action === "official") {
        requireRole("manage");
        check(
          get("name") && (OFFICIAL_DUTIES as readonly string[]).includes(get("duty")),
          "Nama dan tugas wajib.",
        );
        const inserted = await tx.execute(
          sql`insert into tournament.officials(event_id,team,name,duty) select event_id,id,${get("name")},${get("duty")} from contingents where id=${get("team")} and event_id=${event}`,
        );
        check(inserted.rowCount, "Tim tidak sesuai.");
        return;
      }
      if (action === "unlock-class") {
        requireRole("override");
        check(reason, "Alasan membuka kunci wajib.");
        const result = await tx.execute(sql`update class_winners set locked=false,updated_by_user_id=${user.userId},updated_at=now()
          where event_id=${event} and competition_class_id=${id} and locked`);
        check(result.rowCount, "Pemenang kelas tidak terkunci.");
        return;
      }
      if (action === "score" || action === "publish" || action === "publish-class") {
        requireRole("score");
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
        if (action === "score") {
          const [classWinner] = await query<{ locked: boolean }>(
            sql`select locked from class_winners where event_id=${event} and competition_class_id=${game.competition_class_id}`,
          );
          if (game.published || (classWinner?.locked && /^final$/i.test(String(game.round_label).trim()))) requireRole("manage");
        }
        check(
          !game.winner_corner || reason || action !== "score",
          "Alasan koreksi wajib.",
        );
        if (action !== "score") {
          const classPublication = action === "publish-class";
          check(game.winner_corner && (classPublication || !game.published), "Periksa hasil.");
          if (classPublication) {
            check(/^final$/i.test(String(game.round_label).trim()), "Pilih hasil babak Final.");
            const [winner] = await query<{ locked: boolean; published: boolean }>(
              sql`select locked,published from class_winners where event_id=${event} and competition_class_id=${game.competition_class_id} for update`,
            );
            if (winner?.locked) {
              requireRole("override");
              check(reason, "Alasan koreksi juara wajib.");
            }
          }
          const winner = game.winner_corner === "BLUE" ? game.blue_entry_id : game.red_entry_id;
          const runnerUp = game.winner_corner === "BLUE" ? game.red_entry_id : game.blue_entry_id;
          if (!game.published) {
            await tx.execute(sql`update matches set published=true where id=${id}`);
            await tx.execute(
              sql`update matches set blue_entry_id=case when blue_from=${id} then ${winner} else blue_entry_id end,red_entry_id=case when red_from=${id} then ${winner} else red_entry_id end where blue_from=${id} or red_from=${id}`,
            );
          }
          if (classPublication) {
            const result = await tx.execute(sql`insert into class_winners(
              event_id,competition_class_id,class_code_snapshot,class_label_snapshot,discipline_snapshot,
              level_snapshot,age_category_snapshot,gender_snapshot,gold_entry_id,gold_athlete_name,gold_team_name,
              silver_entry_id,silver_athlete_name,silver_team_name,published,locked,published_by_user_id,published_at,updated_by_user_id
            ) select c.event_id,c.id,c.code,c.search_label,c.discipline::text,c.level::text,c.age_category::text,c.gender::text,
              g.entry,g.athletes,g.team,s.entry,s.athletes,s.team,true,true,${user.userId},now(),${user.userId}
            from competition_classes c
            join tournament.published_sides g on g.match_id=${id} and g.entry=${winner}
            join tournament.published_sides s on s.match_id=${id} and s.entry=${runnerUp}
            where c.id=${game.competition_class_id} and c.event_id=${event}
            on conflict(event_id,class_code_snapshot) do update set
              gold_entry_id=excluded.gold_entry_id,gold_athlete_name=excluded.gold_athlete_name,gold_team_name=excluded.gold_team_name,
              silver_entry_id=excluded.silver_entry_id,silver_athlete_name=excluded.silver_athlete_name,silver_team_name=excluded.silver_team_name,
              published=true,locked=true,published_by_user_id=excluded.published_by_user_id,published_at=now(),
              updated_by_user_id=excluded.updated_by_user_id,updated_at=now()`);
            check(result.rowCount, "Snapshot pemenang tidak tersedia.");
          }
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
            const picked = get("pickCandidate");
            if (picked) {
              const [pickedId, pickedTeam, pickedName] = picked.split("|");
              if (pickedId) rows[index].athleteId = pickedId;
              if (pickedTeam) rows[index].team = pickedTeam;
              if (pickedName && !rows[index].athlete)
                rows[index].athlete = pickedName;
            }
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
        await audit("PREVIEW", {
          draftId: String(draft.id),
          kind,
          file: file || "Manual",
          rows: items.length,
        });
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
        const { row, scheduled, number, blue, red, weighResult } = item;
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
          const computedResult =
            row.scheduleOnly === "yes" || !row.kg
              ? "NOT_CHECKED"
              : (weighResult ?? "PASSED");
          const weightVal = row.kg ? Number(row.kg) : null;
          const inserted =
            await tx.execute(sql`insert into weigh_in_logs(entry_id,athlete_id,scheduled,source,measured_weight_kg,result,checked_by_user_id,checked_at)
 values(${blue!.entry},${blue!.athlete},${scheduled},${source},${weightVal},${computedResult}::weigh_in_status,${user.userId},now())
 on conflict(entry_id,athlete_id) do update set
 measured_weight_kg=excluded.measured_weight_kg,
 result=excluded.result,
 scheduled=coalesce(excluded.scheduled,weigh_in_logs.scheduled),
 source=excluded.source,
 checked_by_user_id=excluded.checked_by_user_id,
 checked_at=excluded.checked_at
 where weigh_in_logs.measured_weight_kg is null
 and weigh_in_logs.result='NOT_CHECKED'
 and excluded.measured_weight_kg is not null`);
          check(
            inserted.rowCount,
            "Hasil timbang sudah tercatat sebelumnya dan tidak dapat ditimpa. Pratinjau ulang.",
          );
        }
      }
      await tx.execute(
        sql`update tournament.drafts set confirmed=now() where id=${id}`,
      );
      await audit("CONFIRM", {
        draftId: id,
        kind,
        file: file || "Manual",
        rows: items.length,
      });
    });
    if (!params.has("draft")) params.set("ok", "1");
    revalidatePath("/admin/live");
    revalidatePath("/admin/schedule");
    revalidatePath("/admin/results");
    revalidatePath("/admin/athletes");
    revalidatePath("/dashboard/athletes");
    revalidatePath("/admin/setup");
    revalidatePath("/admin");
    revalidatePath("/admin/weigh-in");
  } catch (err) {
    const message = userError(
      err,
      "Konflik data. Periksa duplikat dan muat ulang.",
    );
    params.set("error", message);
  }
  redirect(
    (get("tab") === "transfer"
      ? user.role === "KONTINGEN" ? "/dashboard/athletes?" : "/admin/athletes?"
      : schedulePage
      ? "/admin/schedule?"
      : weighInPage
        ? "/admin/weigh-in?"
        : resultsPage
          ? "/admin/results?"
          : "/admin/live?") + params,
  );
}

export async function authorizePrint(event: string, report: string) {
  const user = await requireSession();
  check(
    allowed(user.role, "export") && ["report", "certificate"].includes(report),
    "Ekspor tidak diizinkan.",
  );
  await db.execute(
    sql`insert into tournament.history(event_id,actor,impersonator,action) select id,${user.userId},${user.impersonatorId ?? null},${"PRINT " + report} from events where id=${event}`,
  );
}
