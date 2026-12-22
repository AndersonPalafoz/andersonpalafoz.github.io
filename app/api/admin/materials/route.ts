import { SUPER_ADMIN_EMAIL, isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseOffers } from "@/drizzle/schema";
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
import { requireTeacherOrAdmin, canManageMaterial, type AdminAuthSession } from "@/lib/admin-auth";

const isGlobalAdmin = (session: AdminAuthSession) => {
  const email = session.user.email?.toLowerCase();
  return email === SUPER_ADMIN_EMAIL || isAdminRole(session.user.role);
};

function getScopeId(session: AdminAuthSession) {
  return isGlobalAdmin(session) ? undefined : session.user.id;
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
    const parsedOfferId = Number(searchParams.get("offerId"));
    const offerId = Number.isInteger(parsedOfferId) && parsedOfferId > 0 ? parsedOfferId : null;
    const selectedOffer = offerId ? await db.query.courseOffers.findFirst({
      where: and(eq(courseOffers.id, offerId), isNull(courseOffers.deletedAt)),
      columns: { courseId: true },
    }) : null;
    if (offerId && !selectedOffer) return NextResponse.json({ error: "Oferta não encontrada ou arquivada." }, { status: 404 });
    const materials = mode === "trash" ? await getTrashMaterials(scopeId) : await getMaterials(scopeId);
    const scopedMaterials = selectedOffer ? materials.filter((material: { courseId?: number | null }) => material.courseId === selectedOffer.courseId) : materials;
    return NextResponse.json(scopedMaterials);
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

    if (restore) return NextResponse.json(await restoreMaterial(materialId));
    if (permanent) return NextResponse.json(await deleteMaterial(materialId));
    return NextResponse.json(await softDeleteMaterial(materialId));
  } catch (error) {
    console.error("Error deleting material:", error);
    return NextResponse.json({ error: "Não foi possível excluir o material." }, { status: 500 });
  }
}
