/**
 * Decisão de acesso dos layouts internos a partir do usuário RELIDO NO
 * BANCO (auditoria das 14 falhas, item 1: páginas não renderizam com
 * claims antigas do JWT após rebaixamento/exclusão/senha temporária).
 * O proxy continua sendo a primeira barreira; o layout é a segunda, com
 * o papel atual do banco — mesmo critério das APIs (lib/admin-auth.ts).
 */

export type LayoutArea = "admin" | "professor" | "dashboard";

export type LayoutDbUser = {
  role: string;
  approvalStatus: string;
  deletedAt: Date | string | null;
  mustChangePassword: boolean;
} | null;

export type LayoutAccessDecision =
  | { allowed: true }
  | { allowed: false; redirectTo: string };

const LOGIN: Record<LayoutArea, string> = {
  admin: "/login?callbackUrl=/admin",
  professor: "/login?callbackUrl=/professor",
  dashboard: "/login?callbackUrl=/dashboard",
};

export function decideLayoutAccess(
  area: LayoutArea,
  hasSession: boolean,
  dbUser: LayoutDbUser,
): LayoutAccessDecision {
  if (!hasSession || !dbUser) {
    return { allowed: false, redirectTo: LOGIN[area] };
  }
  if (dbUser.deletedAt) {
    return { allowed: false, redirectTo: "/acesso-negado?reason=blocked" };
  }
  if (dbUser.mustChangePassword) {
    return { allowed: false, redirectTo: "/primeiro-acesso" };
  }
  const isAdmin = dbUser.role === "admin" || dbUser.role === "super_admin";
  const approved = dbUser.approvalStatus === "approved";

  if (area === "admin") {
    return isAdmin && approved
      ? { allowed: true }
      : { allowed: false, redirectTo: "/" };
  }
  if (area === "professor") {
    if ((dbUser.role === "professor" || isAdmin) && approved) {
      return { allowed: true };
    }
    return {
      allowed: false,
      redirectTo:
        dbUser.approvalStatus === "rejected"
          ? "/acesso-negado?reason=blocked"
          : "/acesso-pendente",
    };
  }
  // dashboard: aprovado, ou admin (mesma exceção histórica do layout).
  if (approved || isAdmin) return { allowed: true };
  return {
    allowed: false,
    redirectTo:
      dbUser.approvalStatus === "rejected"
        ? "/acesso-negado?reason=blocked"
        : "/acesso-pendente",
  };
}
