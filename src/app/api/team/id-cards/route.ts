import { sql } from "drizzle-orm";
import { db, documentTemplates } from "@/db";
import { getSession } from "@/lib/auth";
import { cardsPdf, type PrintableCard } from "@/lib/card-pdf";
import { readCardTemplate } from "@/lib/certificate-template";
import { normalDuty } from "@/lib/officials";

const message = (text: string, status: number) =>
  new Response(text, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });

/** ID card coach, official, dan manajer yang berkasnya sudah diverifikasi. */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return message("Silakan masuk.", 401);
  if (session.role !== "KONTINGEN" || !session.contingentId)
    return message("Akses khusus akun kontingen.", 403);

  const ids = new URL(request.url).searchParams.get("ids");
  const { rows } = await db.execute<Record<string, string | null>>(sql`
    select o.id,o.name,o.duty,o.photo_key,c.name team,e.id event_id,e.name event,
      e.event_date_label event_date,e.location
    from tournament.officials o join contingents c on c.id=o.team join events e on e.id=c.event_id
    where c.id=${session.contingentId} and c.owner_user_id=${session.userId}
      and o.doc_status='VERIFIED' and o.photo_key is not null
    order by o.name,o.id`);
  const wanted = ids?.split(",");
  const people = rows.filter((row) => !wanted || wanted.includes(row.id!));
  if (!people.length)
    return message(
      "Belum ada ID card yang siap. Lengkapi pas foto dan tunggu verifikasi panitia.",
      404,
    );

  const stored = await db
    .select()
    .from(documentTemplates)
    .where(
      sql`kind='ID_CARD' and status='READY' and (event_id=${people[0].event_id} or event_id is null)`,
    )
    .orderBy(sql`(event_id is not null) desc, updated_at desc, id`);
  const templates = stored.flatMap((row) => {
    const template = readCardTemplate(row);
    return template && row.jabatan !== "Atlet"
      ? [{ row, template, all: row.jabatan === "Semua" }]
      : [];
  });
  const cards: PrintableCard[] = people.flatMap((person) => {
    const duty = normalDuty(person.duty!);
    const chosen =
      templates.find(({ row }) => row.jabatan === duty) ??
      templates.find(({ all }) => all) ??
      templates.find(({ row }) => row.jabatan === "Official") ??
      templates[0];
    const code = `OFC-${person.id!.slice(0, 6).toUpperCase()}`;
    return chosen
      ? [
          {
            ...chosen,
            photoKey: person.photo_key,
            values: {
              "{Nama}": person.name!,
              "{Jabatan}": duty,
              "{Tim}": person.team!,
              "{Kelas}": "",
              "{ID}": code,
              "{id}": code,
              "{Nama_Event}": person.event!,
              "{Tanggal_Event}": person.event_date!,
              "{Lokasi_Event}": person.location!,
            },
          },
        ]
      : [];
  });
  if (!cards.length)
    return message("Panitia belum menyiapkan template ID card.", 404);

  await db.execute(sql`insert into tournament.history(event_id,actor,impersonator,action)
    values(${people[0].event_id},${session.userId},${session.impersonatorId ?? null},'DOWNLOAD ID CARD')`);
  return new Response(await cardsPdf(cards), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="id-card-tim.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
