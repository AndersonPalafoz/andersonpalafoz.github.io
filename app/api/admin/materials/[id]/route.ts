import { isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { requireTeacherOrAdmin, canManageMaterial } from "@/lib/admin-auth";
import { softDeleteMaterial } from "@/lib/db";
import { db } from "@/lib/db";
import { parseMaterialPrice } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { eq } from "drizzle-orm";

// PUT /api/admin/materials/[id] - Editar material
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireTeacherOrAdmin();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { title, category, level, description, fileUrl } = body;
    const { id } = await params;
    const materialId = parseInt(id);

    if (!title || !category) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Preço avulso é decisão comercial: só administradores globais definem.
    // Escopo global só por papel (auditoria M9): e-mail sozinho nunca concede.
    const isGlobalAdmin = isAdminRole(session.user.role);
    let price: string | null | undefined;
    if ("price" in body && isGlobalAdmin) {
      const parsed = parseMaterialPrice(body.price);
      if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
      price = parsed.price;
    }

    // Verificar se material existe
    const existingMaterial = await db.query.materials.findFirst({
      where: eq(materials.id, materialId),
    });

    if (!existingMaterial) {
      return NextResponse.json(
        { error: "Material not found" },
        { status: 404 }
      );
    }

    if (!(await canManageMaterial(session, materialId))) {
      return NextResponse.json(
        { error: "Forbidden: professores só podem gerenciar seus próprios materiais." },
        { status: 403 }
      );
    }

    const updatedMaterial = await db
      .update(materials)
      .set({
        title,
        category,
        level: level || null,
        description: description || null,
        fileUrl: fileUrl || null,
        ...(price !== undefined ? { price } : {}),
        // Preço alterado invalida o Price do Stripe (checkout cobra o novo).
        ...(price !== undefined &&
        existingMaterial.stripePriceId &&
        (existingMaterial.price == null ? null : Math.round(Number(existingMaterial.price) * 100)) !==
          (price == null ? null : Math.round(Number(price) * 100))
          ? { stripePriceId: null }
          : {}),
      })
      .where(eq(materials.id, materialId))
      .returning();

    return NextResponse.json({
      message: "Material updated successfully",
      material: updatedMaterial[0],
    });
  } catch (error) {
    console.error("Error updating material:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/materials/[id] - Deletar material
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireTeacherOrAdmin();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const materialId = parseInt(id);

    // Verificar se material existe
    const existingMaterial = await db.query.materials.findFirst({
      where: eq(materials.id, materialId),
    });

    if (!existingMaterial) {
      return NextResponse.json(
        { error: "Material not found" },
        { status: 404 }
      );
    }

    // Escopo global só por papel (auditoria M9): e-mail sozinho nunca concede.
    const isGlobalAdmin = isAdminRole(session.user.role);
    if (!isGlobalAdmin) {
      if (!(await canManageMaterial(session, materialId))) {
        return NextResponse.json(
          { error: "Forbidden: professores só podem gerenciar seus próprios materiais." },
          { status: 403 }
        );
      }
      // Professor move o próprio material para a lixeira (restaurável);
      // exclusão definitiva continua apenas da administração.
      await softDeleteMaterial(materialId);
      return NextResponse.json({ message: "Material movido para a lixeira." });
    }

    // Sem atalho definitivo: admin também arquiva primeiro; excluir do
    // banco só pela rota principal, a partir da lixeira e com guardas.
    await softDeleteMaterial(materialId);
    return NextResponse.json({ message: "Material arquivado (lixeira). Restaure ou exclua definitivamente pela lixeira." });
  } catch (error) {
    console.error("Error deleting material:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
