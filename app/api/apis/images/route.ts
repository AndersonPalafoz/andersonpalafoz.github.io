import { NextResponse } from "next/server";
import { searchImages } from "@/lib/apis/images";
import { rateLimited } from "@/lib/apis/rate-limit";

const CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (ip && rateLimited({ ip, route: "images", limit: 30 })) {
    return NextResponse.json({ error: "Muitas buscas seguidas. Espere um minuto." },
      { status: 429 });
  }
  const q = new URL(request.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) {
    return NextResponse.json({ error: "Digite o que procura." }, { status: 400 });
  }
  const found = await searchImages(q);
  // Candidata de revisão (ex.: Pixabay sem download+registro local)
  // nunca é servida a aluno por esta rota.
  const images = found.filter((image) => !image.reviewOnly);
  // Crédito/licença vão junto de cada imagem: a UI é obrigada a mostrar.
  return NextResponse.json({ images }, { headers: { "Cache-Control": CACHE } });
}
