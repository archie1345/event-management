import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, documentTemplates } from "@/db";
import { getSession } from "@/lib/auth";
import { cardsPdf } from "@/lib/card-pdf";
import { readCardTemplate } from "@/lib/certificate-template";

export async function GET(
  request: Request,
  context: { params: Promise<{ matchId: string }> },
) {
  const staff = await getSession();
  if (!staff) return new Response(null, { status: 401 });
  if (staff.role === "KONTINGEN") return new Response(null, { status: 403 });
  const match = z.uuid().safeParse((await context.params).matchId);
  if (!match.success) return new Response(null, { status: 404 });

  const {
    rows: [winner],
  } = await db.execute<{
    event_id: string;
    event_name: string;
    event_date: string;
    location: string;
    code: string;
    class_id: string;
    classification: string | null;
    discipline: string;
    athletes: string;
    team: string;
    round_label: string | null;
    score_summary: string | null;
  }>(sql`
    select m.event_id, e.name event_name, e.event_date_label event_date, e.location, s.code, c.id class_id,
      mc.code classification, c.discipline, s.athletes, s.team, m.round_label, m.score_summary
    from matches m
    join events e on e.id=m.event_id
    join competition_classes c on c.id=m.competition_class_id
    left join master_classes cl on cl.id=c.master_class_id
    left join master_classifications mc on mc.id=cl.classification_id
    join tournament.published_sides s on s.match_id=m.id
     and s.entry=case when m.winner_corner='BLUE' then m.blue_entry_id else m.red_entry_id end
    where m.id=${match.data} and m.published`);
  if (!winner) return new Response(null, { status: 404 });

  const templates = await db.select().from(documentTemplates).where(sql`
    kind='PIAGAM' and status='READY' and (event_id=${winner.event_id} or event_id is null)
    and (
      scope_type='DEFAULT' or
      (scope_type='CLASSIFICATION' and scope_value in (${winner.classification}, ${winner.discipline})) or
      (scope_type='CLASS' and scope_value in (${winner.class_id}, ${winner.code}))
    )`)
    .orderBy(sql`case scope_type when 'CLASS' then 0 when 'CLASSIFICATION' then 1 else 2 end,
      (event_id is not null) desc, updated_at desc, id`);
  const chosen = templates
    .map((row) => ({ row, template: readCardTemplate(row) }))
    .find(({ template }) => template);
  if (!chosen?.template)
    return new Response(
      "Belum ada template piagam siap pakai untuk kelas ini.",
      {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );

  const { row, template } = chosen;
  const params = new URL(request.url).searchParams;
  const background = params.get("background") !== "0";
  const values = {
    "{Nama}": winner.athletes,
    "{Tim}": winner.team,
    "{Kelas}": winner.code,
    "{Nama_Event}": winner.event_name,
    "{Tanggal_Event}": winner.event_date,
    "{Lokasi_Event}": winner.location,
    "{Babak}": winner.round_label ?? "",
    "{Skor}": winner.score_summary ?? "",
    "{Juara}": template.language === "en" ? "Match winner" : "Pemenang partai",
    "{Medali}": "",
  };
  const pdf = await cardsPdf([{ row, template, values }], background);
  const download = params.get("download") === "1";
  await db.execute(sql`insert into tournament.history(event_id,actor,impersonator,action)
    values(${winner.event_id},${staff.userId},${staff.impersonatorId ?? null},${download ? "DOWNLOAD PIAGAM" : "PREVIEW PIAGAM"})`);
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="piagam-${match.data}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
