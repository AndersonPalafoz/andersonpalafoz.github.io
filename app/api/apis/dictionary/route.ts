import { NextResponse } from "next/server";
import { lookupDictionary } from "@/lib/apis/dictionary";
import { rateLimited } from "@/lib/apis/rate-limit";

const CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (ip && rateLimited({ ip, route: "dictionary", limit: 60 })) {
    return NextResponse.json({ error: "Muitas buscas seguidas. Espere um minuto." },
      { status: 429 });
  }
  const word = new URL(request.url).searchParams.get("word");
  const result = await lookupDictionary(word ?? "");
  if (!result) {
    return NextResponse.json(
      { error: "Não encontrei essa palavra. Confira a grafia e tente de novo." },
      { status: 404 });
  }
  return NextResponse.json(result, { headers: { "Cache-Control": CACHE } });
}
