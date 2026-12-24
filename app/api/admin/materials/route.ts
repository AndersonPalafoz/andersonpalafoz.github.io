import { isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseOffers, courseSessions } from "@/drizzle/schema";
import {
  getMaterials,
  getTrashMaterials,
  createMaterial,
  parseMaterialPrice,
  updateMaterial,
  softDeleteMaterial,
  restoreMaterial,
  deleteMaterial,
} from "@/lib/db";
import { requireTeacherOrAdmin, canManageCourse, canManageMaterial, type AdminAuthSession } from "@/lib/admin-auth";
import { validateMaterialLayerFields } from "@/lib/course-layers";
import { describeMaterialDeletionImpact, getMaterialDeletionImpact } from "@/lib/material-deletion-impact";
import { materials } from "@/drizzle/schema";

// Escopo global só por papel admin/superadmin (auditoria M9): o e-mail do
// superadmin, sozinho, nunca concede — conta rebaixada a professor volta
// ao escopo dos próprios materiais.
const isGlobalAdmin = (session: AdminAuthSession) => isAdminRole(session.user.role);

function getScopeId(session: AdminAuthSession) {
  return isGlobalAdmin(session) ? undefined : session.user.id;
}

/**
 * Camadas da trilha no material: valida audiência/tipo/fase e, se houver
 * sessão, deriva o curso dela no servidor (cliente nunca manda courseId
 * direto) exigindo que o professor gerencie aquele curso.
 */
async function resolveMaterialLayer(
  admin: AdminAuthSession,
  data: Record<string, unknown>,
): Promise<{ error: string; status: number } | null> {
  const layerError = validateMaterialLayerFields(data);
  if (layerError) return { error: layerError, status: 400 };
  delete data.courseId;
  if (data.sessionId !== undefined && data.sessionId !== null) {
    const sessionId = Number(data.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      return { error: "Sessão da trilha inválida.", status: 400 };
    }
    const [trailSession] = await db
      .select({ id: courseSessions.id, courseId: courseSessions.courseId })
      .from(courseSessions)
      .where(and(eq(courseSessions.id, sessionId), isNull(courseSessions.deletedAt)))
      .limit(1);
    if (!trailSession) return { error: "Sessão da trilha não encontrada.", status: 404 };
    if (!(await canManageCourse(admin, trailSession.courseId))) {
      return { error: "Professores só ligam material à trilha dos próprios cursos.", status: 403 };
    }
    data.sessionId = sessionId;
    data.courseId = trailSession.courseId;
  }
  if (data.audience === "professor") data.isPublic = false;
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const scopeId = getScopeId(admin);
    if (!isGlobalAdmin(admin) && !scopeId) {
      return NextResponse.json({ error: "Sessão de professor sem identificador de autoria." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode");
    const rawOfferId = searchParams.get("offerId");
    const parsedOfferId = rawOfferId === null ? null : Number(rawOfferId);
    if (rawOfferId !== null && (!Number.isInteger(parsedOfferId) || parsedOfferId! <= 0)) {
      return NextResponse.json({ error: "Oferta inválida." }, { status: 400 });
    }
    const offerId = parsedOfferId;
    const selectedOffer = offerId ? await db.query.courseOffers.findFirst({
      where: and(eq(courseOffers.id, offerId), isNull(courseOffers.deletedAt)),
      columns: { courseId: true },
    }) : null;
    if (offerId && !selectedOffer) return NextResponse.json({ error: "Oferta não encontrada ou arquivada." }, { status: 404 });
    if (selectedOffer && !isGlobalAdmin(admin) && !(await canManageCourse(admin, selectedOffer.courseId))) {
      return NextResponse.json({ error: "Você não tem acesso a esta oferta." }, { status: 403 });
    }
    const materials = mode === "trash" ? await getTrashMaterials(scopeId) : await getMaterials(scopeId);
    const scopedMaterials = selectedOffer ? materials.filter((material: { courseId?: number | null }) => material.courseId === selectedOffer.courseId) : materials;
    // Projeção mínima da tela: IDs do Stripe e autoria interna não vão
    // para o navegador (professor incluído).
    return NextResponse.json(scopedMaterials.map((material: Record<string, unknown>) => ({
      id: material.id, title: material.title, description: material.description,
      category: material.category, level: material.level, fileUrl: material.fileUrl,
      lessonId: material.lessonId, downloads: material.downloads, isPublic: material.isPublic,
      courseId: material.courseId, sessionId: material.sessionId, phase: material.phase,
      audience: material.audience, kind: material.kind, version: material.version,
      printInClass: material.printInClass, downloadable: material.downloadable,
      altText: material.altText, price: isGlobalAdmin(admin) ? material.price : null,
      createdAt: material.createdAt, updatedAt: material.updatedAt, deletedAt: material.deletedAt,
    })));
  } catch (error) {
    console.error("Error fetching materials:", error);
    return NextResponse.json({ error: "Não foi possível carregar os materiais." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const data = await request.json();
    // Preço avulso é decisão comercial: só administradores globais definem
    // (mesmo padrão do instructorId). Professores não alteram o preço.
    if (!isGlobalAdmin(admin)) delete data.price;
    if ("price" in data) {
      const parsed = parseMaterialPrice(data.price);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      data.price = parsed.price;
    }
    const layer = await resolveMaterialLayer(admin, data);
    if (layer) return NextResponse.json({ error: layer.error }, { status: layer.status });
    const material = await createMaterial({
      ...data,
      instructorId: isGlobalAdmin(admin) ? data.instructorId : admin.user.id,
    });
    return NextResponse.json(material, { status: 201 });
  } catch (error) {
    console.error("Error creating material:", error);
    return NextResponse.json({ error: "Não foi possível criar o material." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id, ...rawData } = await request.json();
    const materialId = Number(id);
    if (!Number.isInteger(materialId) || materialId <= 0) {
      return NextResponse.json({ error: "ID de material inválido." }, { status: 400 });
    }

    if (!(await canManageMaterial(admin, materialId))) {
      return NextResponse.json({ error: "Forbidden: professores só podem gerenciar seus próprios materiais." }, { status: 403 });
    }

    const data = { ...rawData };
    if (!isGlobalAdmin(admin)) delete data.instructorId;
    // Preço avulso é decisão comercial: só administradores globais definem.
    if (!isGlobalAdmin(admin)) delete data.price;
    if ("price" in data) {
      const parsed = parseMaterialPrice(data.price);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      data.price = parsed.price;
    }
    const layer = await resolveMaterialLayer(admin, data);
    if (layer) return NextResponse.json({ error: layer.error }, { status: layer.status });
    const material = await updateMaterial(materialId, data);
    return NextResponse.json(material);
  } catch (error) {
    console.error("Error updating material:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o material." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireTeacherOrAdmin();
    if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const permanent = searchParams.get("permanent") === "true";
    const restore = searchParams.get("restore") === "true";

    if (!id) return NextResponse.json({ error: "ID is required" }, { status: 400 });
    const materialId = Number(id);
    if (!Number.isInteger(materialId) || materialId <= 0) {
      return NextResponse.json({ error: "ID de material inválido." }, { status: 400 });
    }

    if (permanent && !isGlobalAdmin(admin)) {
      return NextResponse.json({ error: "Exclusão definitiva de material é apenas da administração. Mova para a lixeira ou restaure." }, { status: 403 });
    }
    if (!(await canManageMaterial(admin, materialId, { includeDeleted: restore || permanent }))) {
      return NextResponse.json({ error: "Forbidden: professores só podem gerenciar seus próprios materiais." }, { status: 403 });
    }

    // Estado da lixeira + vínculos validados no servidor (mesma regra
    // dos cursos): definitivo/restaurar só a partir da lixeira, lixeira
    // repetida não reinicia o prazo, cortesia bloqueia o definitivo e
    // exige confirmação reforçada para ir à lixeira.
    const [target] = await db.select({ id: materials.id, deletedAt: materials.deletedAt }).from(materials).where(eq(materials.id, materialId)).limit(1);
    if (!target) return NextResponse.json({ error: "Material não encontrado.", code: "MATERIAL_NOT_FOUND" }, { status: 404 });
    if ((permanent || restore) && !target.deletedAt) {
      return NextResponse.json({ error: "Este material não está na lixeira. Mova-o para a lixeira antes de restaurar ou excluir definitivamente.", code: "MATERIAL_NOT_IN_TRASH" }, { status: 409 });
    }
    if (!permanent && !restore && target.deletedAt) {
      return NextResponse.json({ error: "Este material já está na lixeira.", code: "MATERIAL_ALREADY_IN_TRASH" }, { status: 409 });
    }
    if (restore) return NextResponse.json(await restoreMaterial(materialId));
    const impact = await getMaterialDeletionImpact(materialId);
    if (permanent && impact.blockingTotal > 0) {
      return NextResponse.json(
        { error: `Exclusão definitiva bloqueada: este material tem ${describeMaterialDeletionImpact(impact)}. Mantenha-o na lixeira ou revogue as cortesias antes.`, code: "MATERIAL_DELETE_BLOCKED_BY_GRANTS", impact },
        { status: 409 },
      );
    }
    if (!permanent && impact.blockingTotal > 0 && searchParams.get("confirmImpact") !== "true") {
      return NextResponse.json(
        { error: `Este material tem ${describeMaterialDeletionImpact(impact)}. Quem recebeu cortesia perde o acesso enquanto ele estiver na lixeira.`, code: "MATERIAL_TRASH_CONFIRM_IMPACT", impact },
        { status: 409 },
      );
    }
    if (permanent) return NextResponse.json(await deleteMaterial(materialId));
    return NextResponse.json(await softDeleteMaterial(materialId));
  } catch (error) {
    console.error("Error deleting material:", error);
    return NextResponse.json({ error: "Não foi possível excluir o material." }, { status: 500 });
  }
}
