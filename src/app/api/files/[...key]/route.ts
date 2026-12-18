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
  if (
    keySegments[0] !== "contingents" ||
    !teamId ||
    (!allowed(session.role, "verify") &&
      (session.role !== "KONTINGEN" || session.contingentId !== teamId))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const linked =
    await db.execute(sql`select id from contingents c where id::text=${teamId}
    and (exists(select from athletes where contingent_id=c.id and ${objectKey} in(photo_key,identity_doc_key,belt_cert_key))
    or exists(select from invoices where contingent_id=c.id and payment_proof_key=${objectKey}))`);
  if (!linked.rowCount)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const s3Object = await getFileFromMinio(objectKey);
    if (!s3Object.Body) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bytes = await s3Object.Body.transformToByteArray();
    await db.execute(sql`insert into tournament.history(event_id,actor,action,after_value)
      select event_id,${session.userId},'DOCUMENT ACCESS',to_jsonb(sha256(convert_to(${objectKey},'UTF8'))::text)
      from contingents where id::text=${keySegments[1] ?? ""}`);
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": s3Object.ContentType ?? "application/octet-stream",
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
