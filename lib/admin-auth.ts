import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { users, courses, externalClasses, externalClassTeacherAssignments, materials, courseOffers, courseOfferTeacherAssignments, courseOfferStudents } from "@/drizzle/schema";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { isAdminRole, isSuperAdminRole, isSuperadmin, type StoredRole } from "./role-capabilities";

export interface AdminAuthSession {
  user: {
    id?: number;
    name?: string | null;
    email?: string | null;
    role?: string;
    provider?: string;
    reauthAt?: number;
  };
}

async function getAuthorizedSession(allowedRoles: string[]): Promise<AdminAuthSession | null> {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email || !session?.user) return null;

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  // Senha temporária pendente não usa API administrativa/docente: primeiro
  // define a senha pessoal em /primeiro-acesso.
  if (!user || user.deletedAt || user.approvalStatus !== "approved" || user.mustChangePassword) return null;

  const isSuperAdmin = isSuperAdminRole(user.role);
  if (!isSuperAdmin && !allowedRoles.includes(user.role)) return null;

  return {
    ...session,
    user: { ...session.user, id: user.id, role: user.role },
  } as AdminAuthSession;
}

export async function requireAdmin(): Promise<AdminAuthSession | null> {
  return getAuthorizedSession(["admin", "super_admin"]);
}

export async function requireSuperAdmin(): Promise<AdminAuthSession | null> {
  const session = await getAuthorizedSession(["admin", "super_admin"]);
  if (!session) return null;
  // Papel de superadmin vem do banco (migração 0092 + garantia idempotente
  // em lib/super-admin-schema.ts). O provisório e-mail+admin de
  // `isSuperadmin` fica só como rede de segurança da transição: se o banco
  // recusar o DDL, o Anderson não perde auditoria, cupons e liberação.
  return isSuperadmin({ email: session.user.email, role: session.user.role as StoredRole }) ? session : null;
}

export async function requireTeacherOrAdmin(): Promise<AdminAuthSession | null> {
  return getAuthorizedSession(["admin", "super_admin", "professor"]);
}

/**
 * Guarda único das APIs de aluno/professor/upload: exige sessão cuja
 * conta exista no banco, não esteja excluída e esteja APROVADA.
 * Conta pendente ou recusada não usa API privada, qualquer que seja o
 * papel gravado na sessão. Retorna a sessão normalizada (id/papel do
 * banco) e a linha do usuário para a rota não reler o banco.
 */
export async function requireApprovedUser() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email || !session?.user) return null;

  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || user.deletedAt || user.approvalStatus !== "approved" || user.mustChangePassword) return null;

  return {
    session: {
      ...session,
      user: { ...session.user, id: user.id, role: user.role },
    } as AdminAuthSession,
    user,
  };
}

/**
 * Usuário do banco com conta ativa e aprovada. Contas excluídas
 * (deletedAt) ou não aprovadas (approvalStatus !== "approved") nunca
 * recebem autorização, qualquer que seja o papel.
 */
async function getActiveApprovedDbUser(email: string) {
  const dbUser = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!dbUser || dbUser.deletedAt || dbUser.approvalStatus !== "approved" || dbUser.mustChangePassword) return null;
  return dbUser;
}

function isDbAdmin(dbUser: { role: string }) {
  return isAdminRole(dbUser.role);
}

/**
 * Verifica se o professor autenticado gerencia o curso ou se é administrador/super-admin.
 *
 * FAIL CLOSED: `courses` NÃO tem vínculo explícito com o professor — só
 * o nome em `courses.instructor` (varchar, editável no perfil do
 * usuário, e preenchido com `session.user.name` na criação do curso).
 * Comparar por nome permitiria que qualquer professor assumisse um
 * curso mudando o próprio nome, e curso sem instrutor liberava todo
 * professor. Por isso o professor só gerencia o curso quando há vínculo
 * explícito: ele é dono (`ownerTeacherId`) ou professor atribuído
 * (`courseOfferTeacherAssignments`) de uma oferta (`courseOffers`) desse
 * curso. Sem oferta vinculada, o acesso é NEGADO.
 *
 * GAP DE MODELAGEM (sem migração nesta frente): cursos legados e cursos
 * recém-criados por professores ficam sem gestor até que (a) exista um
 * vínculo explícito curso↔professor no schema (ex.: `instructorId` em
 * `courses` ou tabela de atribuições) e (b) a criação de curso passe a
 * gravá-lo. Ver o relatório da Frente B.
 */
export async function canManageCourse(session: AdminAuthSession, courseId: number, options?: { includeDeleted?: boolean }): Promise<boolean> {
  const email = session.user.email?.toLowerCase();
  if (!email) return false;

  const dbUser = await getActiveApprovedDbUser(email);
  if (!dbUser) return false;
  if (isDbAdmin(dbUser)) return true;
  if (dbUser.role !== "professor") return false;

  const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
  // Lixeira: restaurar/excluir definitivamente o próprio curso exige
  // enxergar o curso excluído (includeDeleted), como já fazia material.
  if (!course || (course.deletedAt && !options?.includeDeleted)) return false;

  // Vínculo explícito via ofertas do curso (não via nome do instrutor).
  const offers = await db.query.courseOffers.findMany({
    where: and(eq(courseOffers.courseId, courseId), isNull(courseOffers.deletedAt)),
    columns: { id: true, ownerTeacherId: true },
  });
  if (offers.length === 0) return false;
  if (offers.some((offer) => offer.ownerTeacherId === dbUser.id)) return true;

  const assignment = await db.query.courseOfferTeacherAssignments.findFirst({
    where: and(
      inArray(courseOfferTeacherAssignments.offerId, offers.map((offer) => offer.id)),
      eq(courseOfferTeacherAssignments.teacherId, dbUser.id)
    ),
  });
  return Boolean(assignment);
}

export async function canManageExternalClass(session: AdminAuthSession, classId: number): Promise<boolean> {
  const email = session.user.email?.toLowerCase();
  if (!email) return false;

  const dbUser = await getActiveApprovedDbUser(email);
  if (!dbUser) return false;
  if (isDbAdmin(dbUser)) return true;
  if (dbUser.role !== "professor") return false;

  const extClass = await db.query.externalClasses.findFirst({ where: eq(externalClasses.id, classId) });
  if (!extClass || extClass.deletedAt) return false;

  if (extClass.teacherId === dbUser.id) return true;
  const assignment = await db.query.externalClassTeacherAssignments.findFirst({
    where: and(
      eq(externalClassTeacherAssignments.externalClassId, classId),
      eq(externalClassTeacherAssignments.teacherId, dbUser.id)
    ),
  });
  return Boolean(assignment);
}


export async function canManageCourseOffer(session: AdminAuthSession, offerId: number): Promise<boolean> {
  const email = session.user.email?.toLowerCase();
  if (!email) return false;

  const dbUser = await getActiveApprovedDbUser(email);
  if (!dbUser) return false;
  if (isDbAdmin(dbUser)) return true;
  if (dbUser.role !== "professor") return false;
  const offer = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
  if (!offer || offer.deletedAt) return false;
  if (offer.ownerTeacherId === dbUser.id) return true;

  const assignment = await db.query.courseOfferTeacherAssignments.findFirst({
    where: and(
      eq(courseOfferTeacherAssignments.offerId, offerId),
      eq(courseOfferTeacherAssignments.teacherId, dbUser.id)
    ),
  });
  return Boolean(assignment);
}

export async function canReadCourseOffer(session: AdminAuthSession, offerId: number): Promise<boolean> {
  const email = session.user.email?.toLowerCase();
  if (!email) return false;

  const dbUser = await getActiveApprovedDbUser(email);
  if (!dbUser) return false;
  if (isDbAdmin(dbUser)) return true;
  if (dbUser.role === "professor" && await canManageCourseOffer(session, offerId)) return true;

  const offer = await db.query.courseOffers.findFirst({ where: eq(courseOffers.id, offerId) });
  if (!offer || offer.deletedAt) return false;

  const enrollment = await db.query.courseOfferStudents.findFirst({
    where: and(eq(courseOfferStudents.offerId, offerId), eq(courseOfferStudents.userId, dbUser.id)),
  });
  // Matrícula cancelada não dá acesso de leitura.
  return Boolean(enrollment && enrollment.status !== "cancelled");
}

export async function canManageMaterial(session: AdminAuthSession, materialId: number, options?: { includeDeleted?: boolean }): Promise<boolean> {
  const email = session.user.email?.toLowerCase();
  if (!email) return false;

  const dbUser = await getActiveApprovedDbUser(email);
  if (!dbUser) return false;
  if (isDbAdmin(dbUser)) return true;
  if (dbUser.role !== "professor") return false;

  const material = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
  if (!material || (material.deletedAt && !options?.includeDeleted)) return false;

  // FAIL CLOSED: sem instructorId explícito, ninguém além de admin gerencia.
  // Antes, instructorId nulo liberava qualquer professor.
  if (!material.instructorId) return false;
  return material.instructorId === dbUser.id;
}
