import { and, eq, isNull, ne, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { externalClasses, externalClassMaterials, externalStudents, users } from "@/drizzle/schema";

/**
 * Acesso a material de turma externa pelo portal do aluno.
 *
 * A checagem é a mesma na emissão do token e no proxy do arquivo:
 * material existe, turma não excluída, aluno vinculado à turma (userId
 * próprio ou e-mail legado sem vínculo) e não inativo. Revogar o vínculo
 * corta também um token ainda dentro da validade.
 */
export async function loadPortalMaterialForUser(
  materialId: number,
  user: { id: number; email: string | null },
): Promise<{ fileUrl: string; title: string } | null> {
  const [material] = await db
    .select({
      fileUrl: externalClassMaterials.fileUrl,
      title: externalClassMaterials.title,
      externalClassId: externalClassMaterials.externalClassId,
    })
    .from(externalClassMaterials)
    .where(eq(externalClassMaterials.id, materialId))
    .limit(1);
  if (!material) return null;

  const [cls] = await db
    .select({ id: externalClasses.id })
    .from(externalClasses)
    .where(and(eq(externalClasses.id, material.externalClassId), isNull(externalClasses.deletedAt)))
    .limit(1);
  if (!cls) return null;

  const email = user.email?.toLowerCase().trim();
  const linkedToUser = email
    ? or(
        eq(externalStudents.userId, user.id),
        and(isNull(externalStudents.userId), eq(externalStudents.email, email)),
      )
    : eq(externalStudents.userId, user.id);
  const [membership] = await db
    .select({ id: externalStudents.id })
    .from(externalStudents)
    .where(and(
      eq(externalStudents.externalClassId, cls.id),
      ne(externalStudents.status, "inactive"),
      linkedToUser,
    ))
    .limit(1);
  if (!membership) return null;

  return { fileUrl: material.fileUrl, title: material.title };
}

/** Usuário do token do portal, relido do banco (aprovado e não excluído). */
export async function loadPortalTokenUser(userId: number | null) {
  if (!userId || !Number.isInteger(userId) || userId <= 0) return null;
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { id: true, email: true, approvalStatus: true, deletedAt: true, mustChangePassword: true },
  });
  if (!user || user.deletedAt || user.approvalStatus !== "approved" || user.mustChangePassword) return null;
  return { id: user.id, email: user.email };
}
