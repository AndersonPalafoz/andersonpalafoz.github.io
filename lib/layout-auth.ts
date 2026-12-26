import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import type { LayoutDbUser } from "@/lib/layout-auth-policy";

/**
 * Usuário atual relido do banco para os layouts internos. Falha de
 * leitura retorna null (fail closed: layout redireciona ao login em vez
 * de renderizar com claims antigas do JWT).
 */
export async function getLayoutDbUser(
  email: string | null | undefined,
): Promise<(LayoutDbUser & { avatarUrl: string | null }) | null> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return null;
  try {
    const user = await db.query.users.findFirst({
      where: eq(users.email, normalized),
      columns: {
        role: true,
        approvalStatus: true,
        deletedAt: true,
        mustChangePassword: true,
        avatarUrl: true,
      },
    });
    return user ?? null;
  } catch (error) {
    console.error("Não foi possível reler o usuário para o layout:", error);
    return null;
  }
}
