import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { strToU8, zipSync } from "fflate";
import {
  readRows,
  columns,
  validate,
  xlsxTemplateDataUri,
} from "../src/lib/imports";
import { userRoleEnum } from "../src/db/schema";
import {
  allowed,
  canAmend,
  normalizeTransferPolicy,
  userError,
  vote,
} from "../src/lib/tournament";

const header = columns.match;
const values = [
  "jatim",
  "2035-01-01",
  "",
  "PRESTASI",
  "SENIOR",
  "K1",
  "A",
  "",
  "Final",
  "Atlet A",
  "A",
  "Atlet B",
  "B",
];
const row = Object.fromEntries(header.map((k, i) => [k, values[i]]));
const event = { slug: "jatim", final_day: "2035-01-02" };
const entries = ["A", "B"].map((team) => ({
  entry: team,
  athlete: team,
  name: "Atlet " + team,
  team,
  code: "K1",
  division: "PRESTASI",
  category: "SENIOR",
  discipline: "KYORUGI",
}));
test("CSV, XLSX and Word tables produce identical match rows", () => {
  const data = [header, values];
  assert.deepEqual(
    readRows(
      "a.csv",
      strToU8(data.map((r) => r.join(",")).join("\n")),
      "match",
    ),
    [row],
  );
  const doc = data
    .map(
      (r) =>
        "<tr>" +
        r.map((v) => "<tc><p><r><t>" + v + "</t></r></p></tc>").join("") +
        "</tr>",
    )
    .join("");
  assert.deepEqual(
    readRows(
      "a.docx",
      zipSync({
        "word/document.xml": strToU8(
          "<document><body><tbl>" + doc + "</tbl></body></document>",
        ),
      }),
      "match",
    ),
    [row],
  );
  const sheet = data
    .map(
      (r, n) =>
        "<row>" +
        r
          .map(
            (v, i) =>
              '<c r="' +
              String.fromCharCode(65 + i) +
              (n + 1) +
              '"><v>' +
              v +
              "</v></c>",
          )
          .join("") +
        "</row>",
    )
    .join("");
  assert.deepEqual(
    readRows(
      "a.xlsx",
      zipSync({
        "xl/worksheets/sheet1.xml": strToU8(
          "<worksheet><sheetData>" + sheet + "</sheetData></worksheet>",
        ),
      }),
      "match",
    ),
    [row],
  );
  assert.throws(() => readRows("bad.csv", strToU8("event,day"), "match"));
});
test("automatic slots, duplicate pairs and invalid registrations", () => {
  const [first, duplicate, bad] = validate(
    [row, row, { ...row, category: "BAD", blue: "missing", day: "2035-02-31" }],
    "match",
    event,
    entries,
    [],
    [],
  );
  assert.deepEqual(first.errors, []);
  assert.equal(first.scheduled, "2035-01-01T08:00");
  assert.equal(first.number, 1);
  assert.match(duplicate.errors.join(), /Duplikat/);
  assert.ok(bad.errors.length >= 3);
  const weigh = {
    ...row,
    time: "09:00",
    athlete: "Atlet A",
    team: "A",
    kg: "54.5",
  };
  const result = validate(
    [weigh, weigh, { ...weigh, class: "wrong" }],
    "weigh",
    event,
    entries,
    [],
    [],
  );
  assert.deepEqual(result[0].errors, []);
  assert.match(result[1].errors.join(), /duplikat/);
  assert.match(result[2].errors.join(), /Kelas/);
});
test("only reasoned Admin amendments and independent transfer votes", () => {
  assert.equal(canAmend(true, "PANITIA", "why"), false);
  assert.equal(canAmend(true, "ADMIN", " "), false);
  assert.ok(canAmend(true, "ADMIN", "fix"));
  assert.deepEqual(userRoleEnum.enumValues, [
    "ADMIN",
    "PANITIA",
    "KONTINGEN",
  ]);
  assert.ok(allowed("ADMIN", "manage") && allowed("ADMIN", "override"));
  assert.ok(!allowed("KONTINGEN", "match") && !allowed("PANITIA", "manage"));
  for (const task of ["match", "weigh", "score", "transfer"]) {
    assert.ok(allowed("PANITIA", task));
  }
  assert.equal(vote("PENDING", "incoming", null, null, true).status, "PENDING");
  assert.equal(
    vote("PENDING", "outgoing", null, true, true).status,
    "APPROVED",
  );
  assert.equal(
    vote("PENDING", "outgoing", null, true, false).status,
    "DISPUTED",
  );
  assert.throws(() => vote("PENDING", "outgoing", true, null, true));
});
test(
  "Postgres D+1, audited override, duplicate identity and historical teams",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const client = new Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await client.connect();
    try {
      await client.query("begin");
      await client.query(readFileSync("tests/fixture.sql", "utf8"));
      const exec = async (q: string) => (await client.query(q)).rows[0];
      async function blocked(q: string, re: RegExp) {
        await exec("savepoint attempt");
        await assert.rejects(exec(q), re);
        await exec("rollback to attempt");
      }
      await blocked(
        "insert into athletes(contingent_id,full_name,gender,birth_place,birth_date,belt_rank,weight_kg,height_cm) select contingent_id,full_name,gender,birth_place,birth_date,belt_rank,weight_kg,height_cm from athletes limit 1",
        /duplicate/,
      );
      await exec(
        "insert into matches(event_id,competition_class_id,arena,match_number,round_label,blue_entry_id,red_entry_id,winner_corner,published) select e.event_id,e.class_id,'A',1,'Final',e.entry,f.entry,'BLUE',true from tournament.entrants e,tournament.entrants f where e.team='A' and f.team='B'",
      );
      await exec(
        "insert into tournament.membership select a.person,b.represented,current_date from tournament.entrants a,tournament.entrants b where a.team='A' and b.team='B'",
      );
      assert.equal(
        (
          await exec(
            "select team from matches join tournament.sides on blue_entry_id=entry",
          )
        ).team,
        "A",
      );
      assert.equal(
        (
          await exec(
            "select tournament.deadline(events)='2035-01-02 17:00:00+00'::timestamptz correct from events where slug='jatim'",
          )
        ).correct,
        true,
      );
      await exec("update events set final_day='2020-01-01' where slug='jatim'");
      await exec(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','test',true) from users where name='Ops'",
      );
      await blocked("delete from matches", /terkunci/);
      await blocked("update athletes set weight_kg=51", /terkunci/);
      await blocked("update events set final_day='2040-01-01'", /terkunci/);
      await exec(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','',true) from users where name='Admin'",
      );
      await blocked("update matches set winner_corner='RED'", /terkunci/);
      await exec("select set_config('tkd.reason','review',true)");
      await exec("update matches set winner_corner='RED'");
      const log = await exec(
        "select * from tournament.history where action='matches UPDATE' order by seq desc limit 1",
      );
      assert.equal(log.before_value.winner_corner, "BLUE");
      assert.equal(log.after_value.winner_corner, "RED");
      assert.equal(log.reason, "review");
      assert.ok(log.actor && log.changed);
    } finally {
      await client.query("rollback");
      await client.end();
    }
  },
);
test("draw links later rounds to winners, rejects a missing branch", async () => {
  const { drawRows } = await import("../src/lib/draw");
  const lines = [
    "Jatim",
    "Competition Area A",
    "SENIOR M-54",
    "4 competitors",
    "2035-01-01",
  ].map((text) => ({ text, x: 400, y: 0 }));
  for (const [x, y, n] of [
    [20, 100, 1],
    [20, 200, 2],
    [620, 100, 3],
    [620, 200, 4],
  ])
    lines.push(
      { x, y, text: n + " - Atlet " + n },
      { x, y: y + 12, text: "Team " + n },
    );
  lines.push(
    { x: 200, y: 156, text: "A01" },
    { x: 600, y: 156, text: "A02" },
    { x: 400, y: 156, text: "A03" },
  );
  const draw = () =>
    drawRows(lines, 800, { ...event, name: "Jatim" }, [
      { ...entries[0], gender: "M", weight: "M-54", team: "INDIVIDUAL" },
    ]);
  const games = draw();
  assert.equal(games[2].blue, "@A01");
  assert.equal(games[2].red, "@A02");
  const roster = [1, 2, 3, 4].map((n) => ({
    ...entries[0],
    name: "Atlet " + n,
    team: "Team " + n,
    entry: String(n),
    athlete: String(n),
  }));
  assert.deepEqual(
    validate(games, "match", event, roster, [], []).flatMap((g) => g.errors),
    [],
  );
  lines.pop();
  assert.throws(draw);
});
test("weigh-in readings require an unambiguous athlete, correct gender and a real weight", () => {
  const athlete = {
    ...entries[0],
    gender: "M",
    class_gender: "M",
    min_kg: 45,
    max_kg: 50,
  };
  const twin = { ...athlete, athlete: "other", entry: "second" };
  const reading = {
    ...row,
    athleteId: "A",
    athlete: "Atlet A",
    team: "A",
    time: "09:00",
    gender: "M",
    kg: "50",
  };
  const errors = (patch: Record<string, string>, used: string[] = []) =>
    validate(
      [{ ...reading, ...patch }],
      "weigh",
      event,
      [athlete, twin],
      [],
      used,
    )[0].errors.join();
  assert.equal(errors({}), "");
  assert.match(errors({ athleteId: "" }), /ambigu/);
  assert.match(errors({ athleteId: "wrong" }), /tidak ditemukan/);
  assert.match(errors({ gender: "F" }), /Gender/);
  assert.match(errors({ day: "2035-02-30" }), /Tanggal/);
  assert.match(errors({ division: "PEMULA" }), /Divisi/);
  assert.match(errors({ event: "wrong" }), /Event/);
  assert.match(errors({ kg: "" }), /wajib/);
  assert.match(errors({ kg: "-2" }), /tidak valid/);
  assert.match(errors({ kg: "45" }), /batas/);
  assert.match(errors({ kg: "50.01" }), /batas/);
  assert.equal(errors({ kg: "50.01", review: "yes" }), "");
  assert.equal(errors({ kg: "", scheduleOnly: "yes" }), "");
  assert.match(errors({}, ["A"]), /duplikat/);
  const csv = columns.weigh
    .map((k) => reading[k as keyof typeof reading])
    .join(",");
  assert.equal(
    readRows(
      "weights.csv",
      strToU8(columns.weigh.join(",") + "\n" + csv),
      "weigh",
    )[0].athleteId,
    "A",
  );
});
test("staff permissions separate transfer approval, export and overrides", () => {
  for (const task of ["view", "import", "edit"])
    assert.ok(allowed("PANITIA", task));
  for (const task of ["approve", "export", "override"])
    assert.equal(allowed("PANITIA", task), false);
  assert.ok(allowed("ADMIN", "approve") && allowed("ADMIN", "export"));
  assert.equal(allowed("KONTINGEN", "import"), false);
  assert.ok(allowed("KONTINGEN", "vote"));
});
test(
  "event transfer exceptions require Admin and allow_exceptions after close, published teams stay frozen",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const c = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await c.connect();
    const run = async (q: string) => (await c.query(q)).rows[0];
    try {
      await run("begin");
      await c.query(readFileSync("tests/fixture.sql", "utf8"));
      await run(
        "update events set zone='Asia/Makassar',cutoff='02:30' where slug='jatim'",
      );
      assert.ok(
        (
          await run(
            "select tournament.deadline(events)='2035-01-02 18:30:00+00'::timestamptz ok from events where slug='jatim'",
          )
        ).ok,
      );
      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','approved',true) from users where name='Admin'",
      );
      await run(
        "insert into tournament.transfers(person,event_id,origin,destination,effective,reason,requester,status) select a.person,a.event_id,a.represented,b.represented,current_date-1,'request',u.id,'APPROVED' from tournament.entrants a,tournament.entrants b,users u where a.team='A' and b.team='B' and u.name='Ops'",
      );
      await run(
        "insert into tournament.membership select person,destination,effective from tournament.transfers",
      );
      const apply =
        "select tournament.apply_transfer(id,event_id) from tournament.transfers";
      await run("savepoint open");
      await run(apply);
      assert.equal(
        (await run("select team from tournament.entrants where name='Atlet A'"))
          .team,
        "B",
      );
      await run("rollback to open");
      await run("update events set registration_open=false, allow_exceptions=false");
      await run("savepoint closed");
      await assert.rejects(run(apply), /tidak diizinkan/);
      await run("rollback to closed");
      await run("update events set allow_exceptions=true");
      await run(apply);
      await run(
        "insert into matches(event_id,competition_class_id,arena,match_number,round_label,blue_entry_id,red_entry_id,winner_corner,published) select a.event_id,a.class_id,'A',1,'Final',a.entry,b.entry,'BLUE',true from tournament.entrants a,tournament.entrants b where a.name='Atlet A' and b.name='Atlet B'",
      );
      await run(
        "update athletes set full_name='Changed' where full_name='Atlet A'",
      );
      await run("update contingents set name='Changed' where name='B'");
      const frozen = await run(
        "select team,athletes from tournament.published_sides s join matches m on m.id=s.match_id and s.entry=m.blue_entry_id",
      );
      assert.deepEqual(frozen, { team: "B", athletes: "Atlet A" });
    } finally {
      await c.query("rollback");
      await c.end();
    }
  },
);
test("XLSX template roundtrip, float cleanup, candidate resolution and derived weigh-in statuses", () => {
  const uri = xlsxTemplateDataUri("weigh", "jatim");
  const b64 = uri.split(",")[1];
  const parsedTemplate = readRows(
    "templat.xlsx",
    new Uint8Array(Buffer.from(b64, "base64")),
    "weigh",
  );
  assert.equal(parsedTemplate.length, 1);
  assert.equal(parsedTemplate[0].event, "jatim");

  // Excel IEEE-754 float noise + trailing blank rows
  const noisyXml =
    "<worksheet><sheetData>" +
    "<row r=\"1\">" +
    columns.weigh
      .map(
        (h, idx) =>
          `<c r="${String.fromCharCode(65 + idx)}1" t="inlineStr"><is><t>${h}</t></is></c>`,
      )
      .join("") +
    "</row>" +
    "<row r=\"2\">" +
    [
      "jatim",
      "2035-01-01",
      "08:45",
      "PRESTASI",
      "SENIOR",
      "K1",
      "id-1",
      "Atlet Kembar",
      "M",
      "A",
      "49.800000000000004",
    ]
      .map((v, idx) =>
        idx === 10
          ? `<c r="K2"><v>${v}</v></c>`
          : `<c r="${String.fromCharCode(65 + idx)}2" t="inlineStr"><is><t>${v}</t></is></c>`,
      )
      .join("") +
    "</row>" +
    "<row r=\"3\"><c r=\"A3\" t=\"inlineStr\"><is><t>   </t></is></c></row>" +
    "</sheetData></worksheet>";
  const xlsxRows = readRows(
    "float.xlsx",
    zipSync({ "xl/worksheets/sheet1.xml": strToU8(noisyXml) }),
    "weigh",
  );
  assert.equal(xlsxRows.length, 1);
  assert.equal(xlsxRows[0].kg, "49.8");

  const roster = [
    {
      entry: "e-1",
      athlete: "id-1",
      name: "Atlet Kembar",
      team: "A",
      code: "K1",
      division: "PRESTASI",
      category: "SENIOR",
      discipline: "KYORUGI",
      gender: "M",
      class_gender: "M",
      min_kg: 46,
      max_kg: 50,
      existing_slot: "2035-01-01T08:00",
    },
    {
      entry: "e-2",
      athlete: "id-2",
      name: "Atlet Kembar",
      team: "A",
      code: "K1",
      division: "PRESTASI",
      category: "SENIOR",
      discipline: "KYORUGI",
      gender: "M",
      class_gender: "M",
      min_kg: 46,
      max_kg: 50,
      existing_slot: null,
    },
  ];

  // Pre-scheduled slot receives actual weight at 08:45 -> PASSED
  const [passed] = validate(xlsxRows, "weigh", event, roster, [], []);
  assert.deepEqual(passed.errors, []);
  assert.equal(passed.weighResult, "PASSED");

  // Duplicate scheduleOnly on pre-scheduled slot is blocked
  const [dupSchedule] = validate(
    [{ ...xlsxRows[0], kg: "", scheduleOnly: "yes" }],
    "weigh",
    event,
    roster,
    [],
    [],
  );
  assert.match(dupSchedule.errors.join(), /Jadwal sudah ada/);

  // Ambiguous name without athleteId surfaces candidates for manual selection
  const [ambiguous] = validate(
    [{ ...xlsxRows[0], athleteId: "" }],
    "weigh",
    event,
    roster,
    [],
    [],
  );
  assert.match(ambiguous.errors.join(), /ambigu/);
  assert.equal(ambiguous.candidates.length, 2);

  // Team mismatch against stable athleteId is flagged explicitly
  const [wrongTeam] = validate(
    [{ ...xlsxRows[0], team: "B" }],
    "weigh",
    event,
    roster,
    [],
    [],
  );
  assert.match(wrongTeam.errors.join(), /Tim tidak sesuai/);

  // Underweight and overweight derive proper statuses after staff review
  const [under] = validate(
    [{ ...xlsxRows[0], athleteId: "id-2", kg: "46.0", review: "yes" }],
    "weigh",
    event,
    roster,
    [],
    [],
  );
  assert.deepEqual(under.errors, []);
  assert.equal(under.weighResult, "UNDERWEIGHT");

  const [over] = validate(
    [{ ...xlsxRows[0], athleteId: "id-2", kg: "50.5", review: "yes" }],
    "weigh",
    event,
    roster,
    [],
    [],
  );
  assert.deepEqual(over.errors, []);
  assert.equal(over.weighResult, "OVERWEIGHT");
});
test("configurable transfer policies and P0001 user error extraction", () => {
  assert.equal(normalizeTransferPolicy(undefined, false), "BOTH_TEAMS");
  assert.equal(normalizeTransferPolicy("ORGANIZER", false), "ORGANIZER");
  assert.equal(normalizeTransferPolicy("SU_ONLY", false), "ORGANIZER");
  assert.equal(normalizeTransferPolicy("BOTH_TEAMS", true), "ORGANIZER");

  assert.equal(
    userError(
      {
        message: "Failed query: update matches set ...",
        cause: { code: "P0001", message: "Event terkunci. Hanya Admin dengan alasan dapat mengubah data." },
      },
      "Fallback",
    ),
    "Event terkunci. Hanya Admin dengan alasan dapat mengubah data.",
  );
  assert.equal(
    userError(new Error("Failed query: select password_hash from users"), "Aman"),
    "Aman",
  );
});
test(
  "Admin temporary unlock/relock, non-overwriting weigh-in upsert and cross-event history preservation",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const c = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await c.connect();
    const run = async (q: string) => (await c.query(q)).rows[0];
    async function blocked(q: string, re: RegExp) {
      await run("savepoint guard");
      await assert.rejects(run(q), re);
      await run("rollback to guard");
    }
    try {
      await run("begin");
      await c.query(readFileSync("tests/fixture.sql", "utf8"));

      // Pre-scheduled NOT_CHECKED weigh-in accepts initial reading, then blocks silent import overwrite
      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','schedule',true) from users where name='Ops'",
      );
      await run(
        "insert into weigh_in_logs(entry_id,athlete_id,scheduled,source,result) select entry,athlete,'2035-01-01T08:00','Impor jadwal.xlsx','NOT_CHECKED' from tournament.entrants where name='Atlet A'",
      );
      const firstWeigh = await c.query(`
        insert into weigh_in_logs(entry_id,athlete_id,scheduled,source,measured_weight_kg,result,checked_at)
        select entry,athlete,'2035-01-01T08:35','Impor hasil.xlsx',52.4,'PASSED',now() from tournament.entrants where name='Atlet A'
        on conflict(entry_id,athlete_id) do update set
          measured_weight_kg=excluded.measured_weight_kg,
          result=excluded.result,
          scheduled=coalesce(excluded.scheduled,weigh_in_logs.scheduled),
          source=excluded.source,
          checked_at=excluded.checked_at
        where weigh_in_logs.measured_weight_kg is null and weigh_in_logs.result='NOT_CHECKED' and excluded.measured_weight_kg is not null
      `);
      assert.equal(firstWeigh.rowCount, 1);

      const secondWeigh = await c.query(`
        insert into weigh_in_logs(entry_id,athlete_id,scheduled,source,measured_weight_kg,result,checked_at)
        select entry,athlete,'2035-01-01T09:00','Impor kedua.xlsx',53.9,'PASSED',now() from tournament.entrants where name='Atlet A'
        on conflict(entry_id,athlete_id) do update set
          measured_weight_kg=excluded.measured_weight_kg
        where weigh_in_logs.measured_weight_kg is null and weigh_in_logs.result='NOT_CHECKED' and excluded.measured_weight_kg is not null
      `);
      assert.equal(secondWeigh.rowCount, 0);
      assert.equal(
        (await run("select measured_weight_kg,result from weigh_in_logs")).measured_weight_kg,
        52.4,
      );

      // Publish Event 1 final result where Atlet A represents Team A
      await run(
        "insert into matches(event_id,competition_class_id,arena,match_number,round_label,blue_entry_id,red_entry_id,winner_corner,score_summary,published) select a.event_id,a.class_id,'A',1,'Final',a.entry,b.entry,'BLUE','2-0',true from tournament.entrants a,tournament.entrants b where a.name='Atlet A' and b.name='Atlet B'",
      );

      // Lock Event 1 past D+1 cutoff
      await run("update events set final_day='2020-01-01' where slug='jatim'");
      assert.equal(
        (await run("select tournament.is_locked(events) locked from events where slug='jatim'")).locked,
        true,
      );

      // PANITIA cannot unlock event or edit results
      await blocked(
        "update events set unlocked_until=clock_timestamp()+interval '2 hours' where slug='jatim'",
        /Hanya Admin/,
      );
      await blocked("update matches set score_summary='2-1'", /terkunci/);

      // Admin without reason cannot unlock; Admin with reason unlocks temporarily, allowing PANITIA edit, then Admin re-locks
      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','',true) from users where name='Admin'",
      );
      await blocked(
        "update events set unlocked_until=clock_timestamp()+interval '2 hours' where slug='jatim'",
        /Hanya Admin/,
      );
      await run("select set_config('tkd.reason','jury window',true)");
      await run(
        "update events set unlocked_until=clock_timestamp()+interval '2 hours' where slug='jatim'",
      );
      assert.equal(
        (await run("select tournament.is_locked(events) locked from events where slug='jatim'")).locked,
        false,
      );

      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','update score during window',true) from users where name='Ops'",
      );
      await run("update matches set score_summary='2-1'");

      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','close window',true) from users where name='Admin'",
      );
      await run("update events set unlocked_until=null where slug='jatim'");
      assert.equal(
        (await run("select tournament.is_locked(events) locked from events where slug='jatim'")).locked,
        true,
      );

      await run(
        "select set_config('tkd.actor',id::text,true),set_config('tkd.reason','late edit',true) from users where name='Ops'",
      );
      await blocked("update matches set score_summary='0-2'", /terkunci/);

      // Transfer Atlet A to Team B effective today, then enroll Atlet A in Event 2 under Team B
      await run(
        "insert into tournament.membership select a.person,b.represented,(now() at time zone 'Asia/Jakarta')::date from tournament.entrants a,tournament.entrants b where a.name='Atlet A' and b.name='Atlet B'",
      );
      await run(
        "insert into events(name,slug,location,bank_name,bank_account_number,bank_account_holder,event_date_label,final_day) values ('Jatim Open 2','jatim-2','Malang','Bank','0','Panitia','2036','2036-06-01')",
      );
      await run(
        "insert into users(name,email,password_hash,role) values ('B2','b2@example.invalid','x','KONTINGEN')",
      );
      await run(
        "insert into contingents(event_id,owner_user_id,name,city,province,manager_name,manager_whatsapp,status) select e.id,u.id,'B','Surabaya','Jatim','Manager','0','UNLOCKED' from events e,users u where e.slug='jatim-2' and u.email='b2@example.invalid'",
      );
      await run(
        "insert into athletes(contingent_id,full_name,gender,birth_place,birth_date,belt_rank,weight_kg,height_cm) select id,'Atlet A','M','Surabaya','2001-01-01','DAN II',55,172 from contingents where event_id=(select id from events where slug='jatim-2')",
      );

      // Same stable person identity across both events, Event 2 represents B, Event 1 history & published result remain A
      const personCount = await run(
        "select count(distinct person)::int cnt from tournament.roster r join athletes a on a.id=r.athlete_id where a.full_name='Atlet A'",
      );
      assert.equal(personCount.cnt, 1);

      const event1Winner = await run(
        "select s.team,s.athletes from matches m join events e on e.id=m.event_id join tournament.published_sides s on s.match_id=m.id and s.entry=m.blue_entry_id where e.slug='jatim'",
      );
      assert.deepEqual(event1Winner, { team: "A", athletes: "Atlet A" });
    } finally {
      await c.query("rollback");
      await c.end();
    }
  },
);
