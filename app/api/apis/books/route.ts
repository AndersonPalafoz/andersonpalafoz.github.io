import { NextResponse } from "next/server";
import { searchBooks } from "@/lib/apis/books";
import { rateLimited } from "@/lib/apis/rate-limit";

const CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (ip && rateLimited({ ip, route: "books", limit: 30 })) {
    return NextResponse.json({ error: "Muitas buscas seguidas. Espere um minuto." },
      { status: 429 });
  }
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return NextResponse.json({ error: "Digite um título ou autor." }, { status: 400 });
  }
  const books = await searchBooks(q);
  return NextResponse.json({ books }, { headers: { "Cache-Control": CACHE } });
}
