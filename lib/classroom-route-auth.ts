import { isAdminRole } from "@/lib/role-capabilities";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { cronUserId } from "@/lib/classroom-cron-auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";

/**
 * Identidade das rotas de sincronização com o Google Classroom.
 *
 * O cron continua entrando pelo segredo próprio (lib/classroom-cron-auth).
 * Para sessão de usuário, a identidade é relida no banco — aprovado, não
 * excluído e sem troca de senha pendente — com o papel vindo do banco, no
 * mesmo padrão de requireTeacherOrAdmin/requireApprovedUser
 * (lib/admin-auth). Antes, bastava a sessão afirmar id/papel: conta
 * reprovada, excluída ou com senha temporária ainda sincronizava.
 */
export async function getClassroomRouteIdentity(request: Request) {
  const scheduledUserId = cronUserId(request);
  if (scheduledUserId) return { userId: scheduledUserId, role: "cron" as const };

  const session = await getServerSession(authOptions);
  const sessionUserId = Number(session?.user?.id);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!session?.user || !Number.isInteger(sessionUserId) || sessionUserId <= 0 || !email) return null;

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || user.id !== sessionUserId || user.deletedAt || user.approvalStatus !== "approved" || user.mustChangePassword) {
    return null;
  }
  return { userId: user.id, role: user.role };
}

export function canSyncClassroomRole(role: string, authorizedRole: string, action: "read" | "roster") {
  if (role === "cron" || isAdminRole(role)) return true;
  if (action === "roster") return false;
  return authorizedRole === "student" || authorizedRole === "teacher" || isAdminRole(authorizedRole);
}

export function isStudentClassroomConnection(authorizedRole: string) {
  return authorizedRole === "student";
}

export function isTeacherClassroomConnection(authorizedRole: string) {
  return authorizedRole === "teacher" || isAdminRole(authorizedRole);
}

export function unauthorizedClassroomResponse() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
