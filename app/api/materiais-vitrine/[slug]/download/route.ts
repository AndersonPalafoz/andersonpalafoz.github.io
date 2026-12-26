import { and, eq, isNull, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { MATERIAIS_VITRINE } from "@/lib/materiais-vitrine-catalogo";

export const dynamic = "force-dynamic";

/**
 * Download gratuito da vitrine passando pelo contador: antes o link ia
 * direto ao PDF estático e o contador ficava em 0 para sempre. Incremento
 * atômico no SQL; se a linha do banco não existir, o arquivo gratuito
 * continua sendo entregue (contagem nunca bloqueia o download).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const item = MATERIAIS_VITRINE.find((m) => m.slug === slug && !m.preco && m.href);
  if (!item?.href) {
    return NextResponse.json({ error: "Material gratuito não encontrado." }, { status: 404 });
  }
  try {
    await db
      .update(materials)
      .set({ downloads: sql`${materials.downloads} + 1` })
      .where(and(eq(materials.title, item.titulo), isNull(materials.deletedAt)));
  } catch {
    // Contagem é acessória: nunca impede a entrega do gratuito.
  }
  return NextResponse.redirect(new URL(item.href, request.url), 307);
}
