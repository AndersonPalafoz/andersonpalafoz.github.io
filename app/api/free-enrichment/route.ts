import { NextRequest, NextResponse } from "next/server";
import { getCulturalQuiz, getDailySentence, searchLicensedImages } from "@/lib/free-enrichment";
import { rateLimited } from "@/lib/apis/rate-limit";

/**
 * Fase 6: quiz cultural, frase do dia e imagens licenciadas — fontes
 * gratuitas sem cadastro, com cache e fallback no servidor. Nenhum dado
 * pessoal é enviado às APIs (só o termo de busca de imagem, quando pedido).
 */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (rateLimited({ ip, route: "free-enrichment", limit: 60 })) {
    return NextResponse.json({ error: "Muitas buscas seguidas. Espere um minuto." }, { status: 429 });
  }
  const kind = request.nextUrl.searchParams.get("kind") ?? "daily";
  const cacheHeaders = { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" };
  try {
    if (kind === "quiz") {
      return NextResponse.json({ quiz: await getCulturalQuiz() }, { headers: cacheHeaders });
    }
    if (kind === "images") {
      const term = request.nextUrl.searchParams.get("term") ?? "";
      return NextResponse.json({ images: await searchLicensedImages(term) }, { headers: cacheHeaders });
    }
    return NextResponse.json({ sentence: await getDailySentence() }, { headers: cacheHeaders });
  } catch {
    return NextResponse.json({ error: "Recurso gratuito indisponível agora." }, { status: 503 });
  }
}
