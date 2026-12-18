import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getFileFromMinio } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key: keySegments } = await context.params;
  const objectKey = keySegments.join("/");

  // Multi-tenant check: KONTINGEN hanya boleh mengakses file milik kontingennya sendiri
  if (session.role === "KONTINGEN") {
    if (
      !session.contingentId ||
      !objectKey.startsWith(`contingents/${session.contingentId}/`)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  try {
    const s3Object = await getFileFromMinio(objectKey);
    if (!s3Object.Body) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const bytes = await s3Object.Body.transformToByteArray();
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": s3Object.ContentType ?? "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
