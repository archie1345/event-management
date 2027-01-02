import { createCanvas, loadImage } from "@napi-rs/canvas";
import { sql } from "drizzle-orm";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { db, documentTemplates } from "@/db";
import { getSession } from "@/lib/auth";
import { fillTemplateText, readCardTemplate } from "@/lib/certificate-template";
import { getFileFromMinio } from "@/lib/storage";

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
  const pxPerMm = 5;
  const canvas = createCanvas(
    Math.round(template.widthMm * pxPerMm),
    Math.round(template.heightMm * pxPerMm),
  );
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (background) {
    if (row.backgroundKey) {
      const resource = await getFileFromMinio(row.backgroundKey);
      if (resource.Body) {
        const image = await loadImage(
          Buffer.from(await resource.Body.transformToByteArray()),
        );
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      }
    } else {
      ctx.strokeStyle = "#20324a";
      ctx.lineWidth = 5;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    }
  }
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
  ctx.fillStyle = background && row.backgroundKey ? "#20324a" : "#18263a";
  ctx.textBaseline = "top";
  for (const layer of template.layers) {
    const size = ((layer.fontSize * 25.4) / 72) * pxPerMm;
    ctx.font = `${layer.italic ? "italic " : ""}${layer.bold ? "bold " : ""}${size}px sans-serif`;
    ctx.textAlign = layer.align;
    const space =
      layer.align === "center"
        ? 2 * Math.min(layer.leftMm, template.widthMm - layer.leftMm)
        : layer.align === "right"
          ? layer.leftMm
          : template.widthMm - layer.leftMm;
    if (space <= 0) continue;
    const lines = fillTemplateText(layer.text, values).split("\n");
    lines.forEach((line, index) =>
      ctx.fillText(
        line,
        layer.leftMm * pxPerMm,
        layer.topMm * pxPerMm + size * 1.2 * index,
        space * pxPerMm,
      ),
    );
  }

  const pdf = await PDFDocument.create();
  pdf.setTitle(template.title);
  pdf.setLanguage(template.language);
  const width = (template.widthMm * 72) / 25.4;
  const height = (template.heightMm * 72) / 25.4;
  const page = pdf.addPage([width, height]);
  page.drawImage(await pdf.embedPng(canvas.toBuffer("image/png")), {
    x: 0,
    y: 0,
    width,
    height,
  });
  const download = params.get("download") === "1";
  await db.execute(sql`insert into tournament.history(event_id,actor,impersonator,action)
    values(${winner.event_id},${staff.userId},${staff.impersonatorId ?? null},${download ? "DOWNLOAD PIAGAM" : "PREVIEW PIAGAM"})`);
  return new Response(Buffer.from(await pdf.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="piagam-${match.data}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
