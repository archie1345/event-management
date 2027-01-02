import { eq } from "drizzle-orm";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { contingents, db, events } from "@/db";
import { getSession } from "@/lib/auth";
import { dayLabel, teamMatches } from "@/lib/team-schedule";

const STATUS = { DONE: "Selesai", SET: "Terjadwal", DRAFT: "Draft" };
const COLUMNS = [
  ["Partai", 60],
  ["Waktu", 105],
  ["Atlet Tim & Sudut", 185],
  ["Kelas & Babak", 210],
  ["Lawan", 155],
  ["Status", 55],
] as const;

/** Jadwal tim dalam PDF A4 mendatar. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  if (session.role !== "KONTINGEN" || !session.contingentId)
    return new Response(null, { status: 403 });
  const [team] = await db
    .select({ name: contingents.name, event: events.name })
    .from(contingents)
    .innerJoin(events, eq(events.id, contingents.eventId))
    .where(eq(contingents.id, session.contingentId));
  if (!team) return new Response(null, { status: 404 });

  const ids = new URL(request.url).searchParams.get("ids")?.split(",");
  const matches = (await teamMatches(session.contingentId)).filter(
    (m) => !ids || ids.includes(m.id),
  );

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Jadwal ${team.name}`);
  pdf.setLanguage("id");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.125, 0.196, 0.29);
  const grey = rgb(0.42, 0.45, 0.47);
  const size = 9;
  const safe = (text: string) => text.replace(/[^\x20-\x7e\xa0-\xff]/g, "?");
  const wrap = (raw: string, width: number, font = regular) => {
    const lines = [""];
    for (const word of safe(raw).split(" ")) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (font.widthOfTextAtSize(next, size) <= width - 8 || !lines.at(-1))
        lines[lines.length - 1] = next;
      else lines.push(word);
    }
    return lines;
  };

  let page = pdf.addPage([841.89, 595.28]);
  let y = 0;
  const startPage = (first: boolean) => {
    if (!first) page = pdf.addPage([841.89, 595.28]);
    y = 550;
    if (first) {
      page.drawText(safe(`Jadwal Pertandingan ${team.name}`), {
        x: 36,
        y,
        size: 16,
        font: bold,
        color: navy,
      });
      page.drawText(safe(team.event), {
        x: 36,
        y: y - 17,
        size: 10,
        font: regular,
        color: grey,
      });
      y -= 46;
    }
    let x = 36;
    for (const [label, width] of COLUMNS) {
      page.drawText(label, { x, y, size, font: bold, color: navy });
      x += width;
    }
    y -= 8;
    page.drawLine({
      start: { x: 36, y },
      end: { x: 806, y },
      thickness: 1,
      color: navy,
    });
    y -= 14;
  };
  startPage(true);
  if (!matches.length)
    page.drawText("Belum ada jadwal pertandingan.", {
      x: 36,
      y,
      size: 10,
      font: regular,
      color: grey,
    });
  for (const m of matches) {
    const cells = [
      m.number,
      `${dayLabel(m.day)} ${m.time} · Arena ${m.arena}`,
      `${m.ours || "-"} (${m.corner === "BLUE" ? "Biru" : "Merah"})`,
      `${m.classLabel} · ${m.round}`,
      m.rival ? `${m.rival} (${m.rivalTeam})` : "Menunggu lawan",
      STATUS[m.status],
    ].map((text, i) => wrap(text, COLUMNS[i][1], i === 0 ? bold : regular));
    const height = Math.max(...cells.map((lines) => lines.length)) * 12 + 8;
    if (y - height < 30) startPage(false);
    let x = 36;
    cells.forEach((lines, i) => {
      lines.forEach((line, n) =>
        page.drawText(line, {
          x,
          y: y - n * 12,
          size,
          font: i === 0 ? bold : regular,
        }),
      );
      x += COLUMNS[i][1];
    });
    y -= height;
    page.drawLine({
      start: { x: 36, y: y + 8 },
      end: { x: 806, y: y + 8 },
      thickness: 0.5,
      color: rgb(0.88, 0.88, 0.88),
    });
    y -= 4;
  }
  return new Response(Buffer.from(await pdf.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="jadwal-tim.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
