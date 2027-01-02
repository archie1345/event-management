import { getRegions } from "@/lib/regions";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("parent") ?? "";
  if (code && !/^\d{2}(\.\d{2})?$/.test(code))
    return Response.json([], { status: 400 });
  try {
    const path = code
      ? `${code.includes(".") ? "districts" : "regencies"}/${code}`
      : "provinces";
    return Response.json(await getRegions(path), {
      headers: { "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return Response.json([], { status: 503 });
  }
}
