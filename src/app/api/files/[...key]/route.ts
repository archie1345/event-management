import { allowed } from "@/lib/tournament";
import { db } from "@/db";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getFileFromMinio } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key: keySegments } = await context.params;
  const objectKey = keySegments.join("/");

  const teamId = keySegments[1];
  const eventFile = keySegments[0] === "events";
  const profileLogo = keySegments[0] === "profiles";
  if (profileLogo && session.role !== "ADMIN" && session.userId !== teamId)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (eventFile && session.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (
    !eventFile && !profileLogo &&
    (keySegments[0] !== "contingents" ||
      !teamId ||
      (!allowed(session.role, "verify") &&
        (session.role !== "KONTINGEN" || session.contingentId !== teamId)))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const linked = profileLogo
    ? await db.execute(sql`select null::uuid as event_id from contingent_profiles where owner_user_id::text=${teamId} and logo_key=${objectKey}
      union all select event_id from contingents where owner_user_id::text=${teamId} and logo_key=${objectKey}`)
    : eventFile
    ? await db.execute(
        sql`select id as event_id from events where id::text=${teamId} and ${objectKey} in (proposal_key,poster_key,logo_key)`,
      )
    : await db.execute(sql`select event_id from contingents c where id::text=${teamId}
    and (${objectKey} in (c.statement_letter_key,c.recommendation_letter_key)
    or exists(select from tournament.officials where team=c.id and ${objectKey} in(photo_key,cert_key))
    or exists(select from athletes where contingent_id=c.id and ${objectKey} in(photo_key,identity_doc_key,belt_cert_key))
    or exists(select from invoices where contingent_id=c.id and payment_proof_key=${objectKey}))`);
  if (!linked.rowCount)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const s3Object = await getFileFromMinio(objectKey);
    if (!s3Object.Body) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bytes = await s3Object.Body.transformToByteArray();
    await db.execute(sql`insert into tournament.history(event_id,actor,impersonator,action,after_value)
      values (${linked.rows[0].event_id},${session.userId},${session.impersonatorId ?? null},'DOCUMENT ACCESS',to_jsonb(sha256(convert_to(${objectKey},'UTF8'))::text))`);
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": s3Object.ContentType ?? "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        ...(profileLogo ? {
          "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
        } : {}),
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "File tidak ditemukan" },
      { status: 404 },
    );
  }
}
