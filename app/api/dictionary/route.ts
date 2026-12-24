import { NextResponse } from "next/server";
import { lookupWord, normalizeWord } from "@/lib/word-lookup";

/**
 * Palavra clicável: só a palavra consultada sai do servidor para as
 * fontes gratuitas (Free Dictionary API + Datamuse), com cache forte.
 * Nenhum dado do aluno é enviado ou guardado aqui.
 */
const CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(request: Request) {
  const word = normalizeWord(new URL(request.url).searchParams.get("word"));
  if (!word) {
    return NextResponse.json(
      { error: "Digite ou toque numa palavra em inglês." },
      { status: 400 },
    );
  }
  const result = await lookupWord(word);
  if (!result) {
    return NextResponse.json(
      { error: "Não encontrei essa palavra. Confira a grafia e tente de novo." },
      { status: 404 },
    );
  }
  return NextResponse.json(result, { headers: { "Cache-Control": CACHE } });
}
