import { cookies } from "next/headers";
import { isAdminRole } from "@/lib/role-capabilities";
import { ROLE_PREVIEW_COOKIE } from "@/lib/role-preview-shared";

export { ROLE_PREVIEW_COOKIE };

/**
 * "Ver como aluno" no servidor: o cookie httpOnly gravado pela rota
 * auditada de superadmin rebaixa a leitura para as regras de aluno.
 * Sem isto, a prévia só trocava o menu e o conteúdo continuava sendo o
 * de admin/professor (materiais do professor, curso pago sem matrícula,
 * material pago da vitrine). Fora de uma requisição (testes/scripts),
 * não há prévia.
 */
export async function isStudentPreview(): Promise<boolean> {
  try {
    const store = await cookies();
    return store.get(ROLE_PREVIEW_COOKIE)?.value === "student";
  } catch {
    return false;
  }
}

export type PreviewAwareUser = {
  id: number;
  role?: string | null;
  approvalStatus?: string | null;
  deletedAt?: Date | null;
} | null;

/**
 * Usuário efetivo para decisão de acesso: em "ver como aluno", admin e
 * superadmin viram aluno comum (mantém id/matrículas próprias, perde
 * escopo global e autoria de professor). Quem já é aluno/professor não
 * muda — o cookie só é gravado para superadmin.
 */
export async function previewStudentUser<T extends PreviewAwareUser>(
  user: T,
): Promise<T | (NonNullable<T> & { role: string; previewStudent: true })> {
  if (!user || !isAdminRole(user.role)) return user;
  if (!(await isStudentPreview())) return user;
  return { ...user, role: "user", previewStudent: true as const };
}

export function isPreviewStudent(user: PreviewAwareUser): boolean {
  return Boolean(
    user && (user as { previewStudent?: boolean }).previewStudent,
  );
}
