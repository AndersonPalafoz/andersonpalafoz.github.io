import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { userVocabulary } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import {
  mergeVocabulary,
  normalizeVocabularyList,
  type VocabularyItem,
} from "@/lib/vocabulary";

export const dynamic = "force-dynamic";

/**
 * Vocabulário pessoal na conta do aluno.
 *
 * GET    lista do servidor.
 * PUT    sincroniza: junta a lista do aparelho com a do servidor
 *        (sem perder palavra de outro aparelho), aplica remoções
 *        explícitas e devolve a lista final.
 * DELETE remove uma palavra (?word=).
 *
 * Enquanto a migração 0099 não é aplicada, a tabela não existe: a
 * rota responde 503 vocabulary_table_missing e o cliente mantém a
 * lista no aparelho, sem erro na tela do aluno.
 */

function isMissingTable(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const code = (current as { code?: string }).code;
    const message = current instanceof Error ? current.message : String(current);
    if (code === "42P01" || /user_vocabulary/.test(message)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

function missingTableResponse() {
  return NextResponse.json(
    {
      error: "Vocabulário no servidor ainda não ativado; a lista fica neste aparelho.",
      code: "vocabulary_table_missing",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

async function approvedUserId(): Promise<{ userId: number } | { response: NextResponse }> {
  const session = await getServerSession(authOptions);
  const sessionUserId = Number(session?.user?.id);
  if (!Number.isInteger(sessionUserId) || sessionUserId <= 0) {
    return { response: NextResponse.json({ error: "Autenticação necessária." }, { status: 401 }) };
  }
  const auth = await requireApprovedUser();
  if (!auth) {
    return { response: NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 }) };
  }
  return { userId: auth.user.id };
}

function toItem(row: typeof userVocabulary.$inferSelect): VocabularyItem {
  return {
    word: row.word,
    translationPt: row.translationPt ?? undefined,
    definition: row.definition ?? undefined,
    sentence: row.sentence ?? undefined,
    savedAt: row.savedAt.toISOString(),
    dueAt: row.dueAt.toISOString(),
    reviews: row.reviews,
  };
}

async function listServerItems(userId: number): Promise<VocabularyItem[]> {
  const rows = await db
    .select()
    .from(userVocabulary)
    .where(eq(userVocabulary.userId, userId))
    .orderBy(desc(userVocabulary.savedAt))
    .limit(500);
  return rows.map(toItem);
}

export async function GET() {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  try {
    return NextResponse.json(
      { items: await listServerItems(auth.userId) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (isMissingTable(error)) return missingTableResponse();
    throw error;
  }
}

export async function PUT(request: Request) {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  const body = await request.json().catch(() => null);
  const incoming = normalizeVocabularyList(body?.items);
  const removedWords = Array.isArray(body?.removedWords)
    ? body.removedWords
        .filter((word: unknown): word is string => typeof word === "string")
        .map((word: string) => word.trim().toLocaleLowerCase("en-US").slice(0, 80))
        .filter(Boolean)
        .slice(0, 500)
    : [];
  try {
    if (removedWords.length > 0) {
      await db
        .delete(userVocabulary)
        .where(
          and(
            eq(userVocabulary.userId, auth.userId),
            inArray(userVocabulary.word, removedWords),
          ),
        );
    }
    const serverItems = await listServerItems(auth.userId);
    const merged = mergeVocabulary(
      incoming.filter((item) => !removedWords.includes(item.word)),
      serverItems,
    );
    for (const item of merged) {
      await db
        .insert(userVocabulary)
        .values({
          userId: auth.userId,
          word: item.word,
          translationPt: item.translationPt ?? null,
          definition: item.definition ?? null,
          sentence: item.sentence ?? null,
          savedAt: new Date(item.savedAt),
          dueAt: new Date(item.dueAt),
          reviews: item.reviews,
        })
        .onConflictDoUpdate({
          target: [userVocabulary.userId, userVocabulary.word],
          set: {
            translationPt: item.translationPt ?? null,
            definition: item.definition ?? null,
            sentence: item.sentence ?? null,
            dueAt: new Date(item.dueAt),
            reviews: item.reviews,
            updatedAt: new Date(),
          },
        });
    }
    return NextResponse.json(
      { items: merged },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (isMissingTable(error)) return missingTableResponse();
    throw error;
  }
}

export async function DELETE(request: Request) {
  const auth = await approvedUserId();
  if ("response" in auth) return auth.response;
  const word = (new URL(request.url).searchParams.get("word") ?? "")
    .trim()
    .toLocaleLowerCase("en-US")
    .slice(0, 80);
  if (!word) return NextResponse.json({ error: "Palavra inválida." }, { status: 400 });
  try {
    await db
      .delete(userVocabulary)
      .where(and(eq(userVocabulary.userId, auth.userId), eq(userVocabulary.word, word)));
    return NextResponse.json({ removed: true });
  } catch (error) {
    if (isMissingTable(error)) return missingTableResponse();
    throw error;
  }
}
