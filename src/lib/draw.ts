import { check } from "./tournament";
import type { Row } from "./imports";

export type DrawClass = {
  code: string;
  category: string;
  division: string;
  gender: string;
  weight: string;
  discipline: string;
  team: string;
};
export const normalize = (s: string) =>
  s.toUpperCase().replace(/[^A-Z0-9+-]/g, "");
export function classTitle(c: DrawClass) {
  return (
    c.category +
    " " +
    (c.discipline === "KYORUGI"
      ? c.weight.split(" ")[0] || ""
      : (c.team === "PAIR" ? "F" : c.gender) + c.team)
  );
}
type Point = { x: number; y: number; text: string };
export function drawRows(
  lines: Point[],
  width: number,
  event: { name: string; slug: string },
  classes: DrawClass[],
) {
  const [title, area, label, count, date, ...body] = lines;
  check(
    date && normalize(title.text) === normalize(event.name),
    "Nama event PDF berbeda atau halaman berupa gambar.",
  );
  const arena = /Competition Area (\w+)/i.exec(area.text)?.[1];
  const candidates = classes.filter(
    (c) => normalize(classTitle(c)) === normalize(label.text),
  );
  check(
    arena && candidates.length === 1,
    "Arena atau kelas ambigu: " + label.text + ". Pilih kode kelas.",
  );
  const cls = candidates[0];
  const middle = width / 2;
  const nodes: { y: number; left: boolean; name: string; team: string }[] = [];
  const games: Point[] = [];
  for (let i = 0; i < body.length; i++) {
    const p = body[i];
    if (/^[A-Z]\d+$/.test(p.text) && p.text.startsWith(arena)) {
      games.push(p);
      continue;
    }
    if (
      !/^\d+\s+-\s+|\s+-\s*(?:\d+|\.\.\.)$/.test(p.text) &&
      !(p.x > middle && p.text.endsWith("..."))
    )
      continue;
    const team = body[++i];
    check(team && Math.abs(team.y - p.y) < 35, "Tim tidak terbaca.");
    nodes.push({
      y: (p.y + team.y) / 2,
      left: p.x < middle,
      name: p.text
        .replace(/^\d+\s+-\s+|\s+-\s*(?:\d+|\.\.\.)$/g, "")
        .replace(/\s*\(\d+\)$/, "")
        .trim(),
      team: team.text,
    });
  }
  check(
    nodes.length === parseInt(count.text) &&
      games.length === nodes.length - 1 &&
      games.length > 0,
    "Bagan tidak lengkap atau tanpa lawan. Gunakan input manual.",
  );
  games.sort((a, b) => Math.abs(b.x - middle) - Math.abs(a.x - middle));
  const rows: Row[] = [];
  for (const [index, g] of games.entries()) {
    const final = index === games.length - 1;
    const pair = nodes
      .filter((n) => final || n.left === g.x < middle)
      .sort((a, b) => Math.abs(a.y - g.y) - Math.abs(b.y - g.y))
      .slice(0, 2);
    check(pair.length === 2, "Cabang bagan tidak lengkap.");
    pair.sort((a, b) => (final ? Number(b.left) - Number(a.left) : a.y - b.y));
    const [blue, red] = pair;
    check(
      final ? blue.left && !red.left : blue.y < g.y && red.y > g.y,
      "Posisi cabang ambigu. Gunakan input manual.",
    );
    for (const n of pair) nodes.splice(nodes.indexOf(n), 1);
    nodes.push({ y: g.y, left: g.x < middle, name: "@" + g.text, team: "" });
    const number = Number(g.text.slice(arena.length));
    const minutes = 480 + (number - 1) * 10;
    rows.push({
      event: event.slug,
      day: date.text,
      time:
        String(Math.floor(minutes / 60)).padStart(2, "0") +
        ":" +
        String(minutes % 60).padStart(2, "0"),
      arena,
      number: String(number),
      round: final ? "Final" : g.text,
      division: cls.division,
      category: cls.category,
      class: cls.code,
      blue: blue.name,
      blueTeam: blue.team,
      red: red.name,
      redTeam: red.team,
      link: g.text,
    });
  }
  return rows;
}
export async function pdfRows(
  bytes: Uint8Array,
  page: number,
  event: { name: string; slug: string },
  classes: DrawClass[],
) {
  await import("@napi-rs/canvas");
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: bytes, verbosity: 0 });
  try {
    const doc = await task.promise;
    check(
      Number.isInteger(page) && page > 0 && page <= doc.numPages,
      "Nomor halaman tidak valid.",
    );
    const sheet = await doc.getPage(page);
    const text = await sheet.getTextContent();
    const lines = text.items.flatMap((item) =>
      "str" in item && item.str.trim()
        ? [
            {
              text: item.str.trim(),
              x: item.transform[4],
              y: sheet.view[3] - item.transform[5],
            },
          ]
        : [],
    );
    return drawRows(lines, sheet.view[2], event, classes);
  } finally {
    await task.destroy();
  }
}
