import { unzipSync, strFromU8 } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { parse } from "csv-parse/sync";
import { type DrawClass, normalize, classTitle } from "./draw";
import { check, validDay } from "./tournament";

export const columns = {
  match: [
    "event",
    "day",
    "time",
    "division",
    "category",
    "class",
    "arena",
    "number",
    "round",
    "blue",
    "blueTeam",
    "red",
    "redTeam",
  ],
  weigh: [
    "event",
    "day",
    "time",
    "division",
    "category",
    "class",
    "athleteId",
    "athlete",
    "gender",
    "team",
    "kg",
  ],
};
export type Kind = keyof typeof columns;
export type Row = Record<string, string>;
const list = <T>(v: T | T[] | undefined): T[] =>
  v == null ? [] : Array.isArray(v) ? v : [v];
function office(bytes: Uint8Array, word: boolean, bob = false): string[][] {
  let size = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      size += f.originalSize;
      check(size <= (bob ? 45_000_000 : 12_000_000), "Arsip terlalu besar.");
      return [
        "xl/sharedStrings.xml",
        bob ? "xl/worksheets/sheet3.xml" : "xl/worksheets/sheet1.xml",
        "word/document.xml",
      ].includes(f.name);
    },
  });
  function xml(path: string) {
    check(files[path], "Tabel tidak ditemukan.");
    const source = strFromU8(files[path]);
    check(
      !/<!DOCTYPE|<!ENTITY/i.test(source) &&
        XMLValidator.validate(source) === true,
      "XML tidak valid.",
    );
    return new XMLParser({
      ignoreAttributes: false,
      removeNSPrefix: true,
      parseTagValue: false,
      processEntities: false,
    }).parse(source);
  }
  if (word) {
    const tables = list(xml("word/document.xml").document?.body?.tbl);
    check(tables.length === 1, "Gunakan satu tabel Word.");
    return list(tables[0].tr).map((r) =>
      list(r.tc).map((c) =>
        list(c.p)
          .flatMap((p) =>
            list(p.r).map((run) => run.t?.["#text"] ?? run.t ?? ""),
          )
          .join(""),
      ),
    );
  }
  const strings = files["xl/sharedStrings.xml"]
    ? list(xml("xl/sharedStrings.xml").sst?.si).map(
        (s) =>
          s.t?.["#text"] ??
          s.t ??
          list(s.r)
            .map((r) => r.t)
            .join(""),
      )
    : [];
  return list(
    xml(bob ? "xl/worksheets/sheet3.xml" : "xl/worksheets/sheet1.xml").worksheet
      ?.sheetData?.row,
  ).map((row) => {
    const out: string[] = [];
    for (const cell of list(row.c)) {
      const ref = /^([A-Z])\d+$/.exec(cell["@_r"]);
      if (bob && (!ref || !"BDEJKL".includes(ref[1]))) continue;
      check(
        ref && (bob || cell.f === undefined),
        "Gunakan nilai tanpa rumus pada kolom A–Z.",
      );
      out[ref[1].charCodeAt(0) - 65] = String(
        cell["@_t"] === "s"
          ? (strings[Number(cell.v)] ?? "")
          : (cell.is?.t?.["#text"] ?? cell.is?.t ?? cell.v ?? ""),
      );
    }
    return out;
  });
}
export function bobRows(
  bytes: Uint8Array,
  event: string,
  day: string,
  time: string,
  classes: DrawClass[],
): Row[] {
  const [header, ...rows] = office(bytes, false, true);
  check(
    header?.[1] === "tim_kontingen" &&
      header[3] === "namalengkap" &&
      header[9] === "klasifikasi" &&
      header[10] === "divisi" &&
      header[11] === "class",
    "Lembar prestasi BOB tidak cocok.",
  );
  return rows
    .filter((r) => r[9]?.trim() === "KYORUGI PRESTASI")
    .map((r) => {
      const gender =
        r[4] === "Perempuan" ? "F" : r[4] === "Laki-laki" ? "M" : "?";
      const title = r[10] + " " + gender + r[11];
      const found = classes.filter(
        (c) =>
          c.discipline === "KYORUGI" &&
          c.division === "PRESTASI" &&
          normalize(classTitle(c)) === normalize(title),
      );
      return {
        event,
        day,
        time,
        division: "PRESTASI",
        category: found[0]?.category ?? r[10],
        class: found.length === 1 ? found[0].code : "? " + title,
        gender,
        athlete: r[3]?.trim() ?? "",
        team: r[1]?.trim() ?? "",
        kg: "",
      };
    });
}
export function readRows(name: string, bytes: Uint8Array, kind: Kind): Row[] {
  check(bytes.length <= 2_000_000, "Batas berkas 2 MB.");
  const ext = name.split(".").pop()?.toLowerCase();
  check(
    ext && ["xlsx", "docx", "csv", "tsv"].includes(ext),
    "Format tidak didukung.",
  );
  const rows: string[][] =
    ext === "xlsx" || ext === "docx"
      ? office(bytes, ext === "docx")
      : parse(bytes, {
          bom: true,
          delimiter: ext === "tsv" ? "\t" : ",",
          trim: true,
          skip_empty_lines: true,
          to: 1002,
        });
  const header = rows.shift()?.map((s) => s.trim());
  const required = columns[kind].filter(
    (k) => !["athleteId", "gender", "athlete"].includes(k),
  );
  check(
    header &&
      new Set(header).size === header.length &&
      header.every((k) => columns[kind].includes(k)) &&
      required.every((k) => header.includes(k)) &&
      (kind !== "weigh" ||
        header.includes("athleteId") ||
        header.includes("athlete")),
    "Kolom wajib: " + columns[kind].join(", "),
  );
  check(rows.length > 0 && rows.length <= 1000, "Gunakan 1–1000 baris.");
  return rows.map((r, i) => {
    check(r.length <= header.length, "Kolom berlebih pada baris " + (i + 2));
    return Object.fromEntries(header.map((k, j) => [k, (r[j] ?? "").trim()]));
  });
}

export type Entrant = {
  entry: string;
  athlete: string;
  name: string;
  team: string;
  code: string;
  division: string;
  category: string;
  discipline: string;
  gender?: string;
  class_gender?: string;
  min_kg?: number | null;
  max_kg?: number | null;
  existing_slot?: string | null;
};
export type Slot = {
  arena: string;
  number: number;
  scheduled: string;
  blue: string;
  red: string;
  round: string;
};
export function validate(
  rows: Row[],
  kind: Kind,
  event: { slug: string; final_day: string },
  entries: Entrant[],
  slots: Slot[],
  weighed: string[],
) {
  const used = new Set(weighed);
  const games = [...slots];
  const links = new Map<string, string>();
  const athleteIds = new Map<string, string[]>();
  for (const entry of entries) {
    const ids = athleteIds.get(entry.entry) ?? [];
    ids.push(entry.athlete);
    athleteIds.set(entry.entry, ids);
  }
  return rows.map((row, i) => {
    const errors: string[] = [];
    const fail = (condition: unknown, msg: string) => {
      if (!condition) errors.push(msg);
    };
    fail(row.event === event.slug, "Event salah");
    fail(
      validDay(row.day) && row.day <= event.final_day,
      "Tanggal tidak valid atau melewati hari terakhir",
    );
    const group = entries.filter((e) => e.code === row.class);
    fail(group.length, "Kelas tidak valid atau belum ada peserta lunas");
    fail(
      group.some(
        (e) => e.division === row.division && e.category === row.category,
      ),
      "Divisi/kategori tidak cocok",
    );
    function find(name: string, team: string) {
      if (kind === "weigh") {
        const key = row.athleteId || name;
        const candidates = group.filter(
          (e) => e.team.toLowerCase() === team.toLowerCase(),
        );
        const exact = candidates.filter((e) => e.athlete === key);
        const matches =
          row.athleteId || exact.length
            ? exact
            : candidates.filter(
                (e) => name && e.name.toLowerCase() === name.toLowerCase(),
              );
        fail(
          matches.length === 1,
          matches.length > 1
            ? "Nama ambigu. Isi ID atlet."
            : "Atlet atau tim tidak ditemukan",
        );
        const athlete = matches.length === 1 ? matches[0] : undefined;
        if (athlete) {
          fail(
            !row.athleteId ||
              !name ||
              athlete.name.toLowerCase() === name.toLowerCase(),
            "ID dan nama atlet berbeda",
          );
          fail(
            (!row.gender || row.gender.toUpperCase() === athlete.gender) &&
              (!athlete.class_gender ||
                athlete.class_gender === "MIXED" ||
                athlete.class_gender === athlete.gender),
            "Gender tidak sesuai dengan atlet atau kelas",
          );
        }
        return athlete;
      }
      if (row.link && name.startsWith("@")) {
        const time = links.get(name);
        fail(time && time < row.day + "T" + row.time, "Urutan babak salah");
        links.delete(name);
        return { ...group[0], entry: name, athlete: name };
      }
      const names = name.toLowerCase().split(/,\s*/).sort();
      const found = group.filter(
        (e) =>
          name &&
          team &&
          (e.name.toLowerCase() === name.toLowerCase() ||
            e.athlete === name ||
            e.entry === name ||
            (names.length > 1 &&
              group
                .filter((m) => m.entry === e.entry)
                .map((m) => m.name.toLowerCase())
                .sort()
                .join(",") === names.join(","))) &&
          e.team.toLowerCase() === team.toLowerCase(),
      );
      fail(
        new Set(found.map((e) => e.entry)).size === 1,
        "Atlet/tim tidak ditemukan atau ambigu: " +
          (name || "—") +
          " / " +
          (team || "—"),
      );
      return found[0];
    }
    const time =
      row.time ||
      (kind === "match"
        ? String(8 + Math.floor(i / 6)).padStart(2, "0") +
          ":" +
          String((i % 6) * 10).padStart(2, "0")
        : "");
    fail(/^([01]\d|2[0-3]):[0-5]\d$/.test(time), "Jam harus HH:mm");
    const scheduled = row.day + "T" + time;
    const number = Number(row.number || i + 1);
    const blue =
      kind === "match"
        ? find(row.blue, row.blueTeam)
        : find(row.athlete, row.team);
    const red = kind === "match" ? find(row.red, row.redTeam) : undefined;
    if (kind === "match") {
      fail(
        row.arena &&
          row.round &&
          Number.isSafeInteger(number) &&
          number > 0 &&
          number <= 2147483647,
        "Arena, nomor atau babak tidak valid",
      );
      fail(blue?.entry !== red?.entry, "Peserta sama");
      const athletes = (id?: string) => athleteIds.get(id ?? "") ?? [];
      const participants = [...athletes(blue?.entry), ...athletes(red?.entry)];
      fail(
        new Set(participants).size === participants.length,
        "Atlet berada di kedua sudut",
      );
      fail(
        !games.some(
          (g) =>
            (g.arena.toLowerCase() === row.arena.toLowerCase() &&
              (g.number === number || g.scheduled === scheduled)) ||
            (g.scheduled === scheduled &&
              [...athletes(g.blue), ...athletes(g.red)].some((a) =>
                participants.includes(a),
              )) ||
            (g.round === row.round &&
              [g.blue, g.red].includes(blue?.entry ?? "") &&
              [g.blue, g.red].includes(red?.entry ?? "")),
        ),
        "Duplikat atau bentrok arena/atlet",
      );
      if (row.link) links.set("@" + row.link, scheduled);
      if (blue && red)
        games.push({
          arena: row.arena,
          number,
          scheduled,
          blue: blue.entry,
          red: red.entry,
          round: row.round,
        });
    } else {
      const kg = Number(row.kg);
      if (row.scheduleOnly === "yes")
        fail(!row.kg, "Mode jadwal tidak menerima hasil timbang");
      else
        fail(
          /^\d+(\.\d{1,2})?$/.test(row.kg) && kg > 0 && kg < 500,
          row.kg ? "Berat tidak valid" : "Berat wajib diisi",
        );
      if (blue) {
        fail(blue.discipline === "KYORUGI", "Kelas timbang harus Kyorugi");
        fail(
          !used.has(blue.entry),
          "Data timbang duplikat. Gunakan koreksi untuk hasil tersimpan.",
        );
        used.add(blue.entry);
        if (blue.existing_slot)
          fail(
            blue.existing_slot === scheduled && !!row.kg,
            "Jadwal sudah ada. Periksa jam dan berat.",
          );
        if (
          kg > 0 &&
          kg < 500 &&
          ((blue.min_kg != null && kg <= blue.min_kg) ||
            (blue.max_kg != null && kg > blue.max_kg))
        ) {
          fail(
            row.review === "yes",
            "Berat di luar batas kelas. Periksa dan tandai berat aktual.",
          );
        }
      }
    }
    return { row, scheduled, number, blue, red, errors };
  });
}
