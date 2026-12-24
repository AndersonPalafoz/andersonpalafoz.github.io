import { NextResponse } from "next/server";
import {
  looksPortuguese,
  lookupWord,
  normalizeWord,
  PORTUGUESE_WORD_MESSAGE,
} from "@/lib/word-lookup";

/**
 * Palavra clicável: só a palavra consultada sai do servidor para as
 * fontes gratuitas (Free Dictionary API + Datamuse + MyMemory PT), com
 * cache forte. A frase de contexto (curta, do exercício) serve só para
 * escolher o sentido principal aqui no servidor e nunca é repassada.
 * Nenhum dado do aluno é enviado ou guardado aqui.
 */
const CACHE = "public, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("word");
  if (looksPortuguese(raw)) {
    return NextResponse.json({ error: PORTUGUESE_WORD_MESSAGE }, { status: 400 });
  }
  const word = normalizeWord(raw);
  if (!word) {
    return NextResponse.json(
      { error: "Digite ou toque numa palavra em inglês." },
      { status: 400 },
    );
  }
  const context = (params.get("context") ?? "").slice(0, 200) || null;
  const result = await lookupWord(word, { context });
  if (!result) {
    return NextResponse.json(
      { error: "Não encontrei essa palavra. Confira a grafia e tente de novo." },
      { status: 404 },
    );
  }
  return NextResponse.json(result, {
    headers: { "Cache-Control": context ? "private, max-age=3600" : CACHE },
  });
}
