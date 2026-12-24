import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { and, eq, inArray, isNull, notInArray, or } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { materials, savedMaterials } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { TEACHER_ONLY_KINDS } from "@/lib/course-layers";

function currentUserId(session: { user?: { id?: string | null } } | null) {
  const value = Number(session?.user?.id);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function materialIdFrom(value: unknown) {
  const materialId = Number(value);
  return Number.isInteger(materialId) && materialId > 0 ? materialId : null;
}

export async function GET(request: Request) {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;

  const idsParam = new URL(request.url).searchParams.get("ids");
  const ids = idsParam?.split(",").map(materialIdFrom).filter((id): id is number => id !== null).slice(0, 30);
  const where = ids?.length ? and(eq(savedMaterials.userId, userId), inArray(savedMaterials.materialId, ids)) : eq(savedMaterials.userId, userId);
  try {
    // Só os campos exibidos: a lista de salvos não pode depender das colunas
    // de preço/Stripe do material (migração de preço ainda não aplicada em
    // produção derrubava a rota inteira com "column ...price does not exist").
    const items = await db.query.savedMaterials.findMany({
      where,
      with: { material: { columns: { id: true, title: true, description: true, category: true, level: true } } },
    });
    return NextResponse.json({ materialIds: items.map((item) => item.materialId), items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Não foi possível carregar os materiais salvos." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;
  const body = await request.json().catch(() => null);
  const materialId = materialIdFrom(body?.materialId);
  if (!materialId) return NextResponse.json({ error: "Material inválido." }, { status: 400 });

  try {
    // Idem: salvar só precisa confirmar que o material existe e é público,
    // sem ler preço/Stripe.
    const material = await db.query.materials.findFirst({
      where: and(
        eq(materials.id, materialId),
        eq(materials.isPublic, true),
        or(isNull(materials.audience), eq(materials.audience, "aluno")),
        or(isNull(materials.kind), notInArray(materials.kind, [...TEACHER_ONLY_KINDS])),
      ),
      columns: { id: true },
    });
    if (!material) return NextResponse.json({ error: "Material não encontrado ou indisponível." }, { status: 404 });
    const existing = await db.query.savedMaterials.findFirst({ where: and(eq(savedMaterials.userId, userId), eq(savedMaterials.materialId, materialId)) });
    if (existing) return NextResponse.json({ saved: true, materialId });
    await db.insert(savedMaterials).values({ userId, materialId });
    return NextResponse.json({ saved: true, materialId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível salvar o material." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!currentUserId(await getServerSession(authOptions))) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  const userId = auth.user.id;
  const materialId = materialIdFrom(new URL(request.url).searchParams.get("materialId"));
  if (!materialId) return NextResponse.json({ error: "Material inválido." }, { status: 400 });
  try {
    await db.delete(savedMaterials).where(and(eq(savedMaterials.userId, userId), eq(savedMaterials.materialId, materialId)));
    return NextResponse.json({ saved: false, materialId });
  } catch {
    return NextResponse.json({ error: "Não foi possível remover o material salvo." }, { status: 500 });
  }
}
