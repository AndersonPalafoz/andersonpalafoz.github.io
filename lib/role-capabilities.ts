export type StoredRole = "user" | "student" | "professor" | "admin" | "super_admin" | undefined | null;
export type EffectiveRole = "student" | "professor" | "admin" | "superadmin";

// E-mail da conta do Anderson. Usado SOMENTE como diferenciador
// PROVISÓRIO entre administradores (ver getEffectiveRole). Não é
// prova de privilégio por si só.
export const SUPER_ADMIN_EMAIL = "palafozanderson@gmail.com";
const LEGACY_SUPERADMIN_EMAIL = SUPER_ADMIN_EMAIL;

/**
 * Papel efetivo derivado do `role` persistido no banco.
 *
 * O e-mail sozinho NÃO concede papel: com role "user" (ou qualquer
 * papel que não seja "admin"/"super_admin"), o resultado é o papel do
 * banco. O JWT já resolve `role` exclusivamente do banco (lib/auth.ts).
 *
 * A migração 0092 adiciona "super_admin" ao enum e atribui o papel à
 * conta do Anderson; o runtime garante o mesmo de forma idempotente
 * (lib/super-admin-schema.ts). O provisório e-mail+admin abaixo fica só
 * como rede de segurança da transição: se o banco recusar o DDL, o
 * Anderson não perde as funções exclusivas de superadmin.
 */
export function getEffectiveRole(input: { email?: string | null; role?: StoredRole }): EffectiveRole {
  if (input.role === "super_admin") return "superadmin";
  if (input.role === "admin" && input.email?.trim().toLowerCase() === LEGACY_SUPERADMIN_EMAIL) return "superadmin";
  if (input.role === "admin") return "admin";
  if (input.role === "professor") return "professor";
  return "student";
}

export function canAccessAdminPortal(input: { email?: string | null; role?: StoredRole }) {
  const role = getEffectiveRole(input);
  return role === "superadmin" || role === "admin";
}

export function canAccessProfessorPortal(input: { email?: string | null; role?: StoredRole }) {
  const role = getEffectiveRole(input);
  return role === "superadmin" || role === "admin" || role === "professor";
}

export function isSuperadmin(input: { email?: string | null; role?: StoredRole }) {
  return getEffectiveRole(input) === "superadmin";
}

/**
 * Checagem estrita de papel "super_admin" vindo do banco.
 *
 * Aqui só o papel persistido conta, sem e-mail. A comparação é sobre
 * `string` porque nem toda origem de papel passa pelo tipo do enum.
 */
export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === "super_admin";
}

/**
 * Papel administrativo persistido (ou efetivo): "admin", "super_admin"
 * (enum do banco) e "superadmin" (papel efetivo derivado).
 * Usar em vez de comparações ad-hoc `role === "admin"`, que trancariam
 * o Anderson fora após a migração que atribuir "super_admin" à conta
 * dele. Não concede nada por e-mail: o provisório e-mail+admin vive
 * somente em `getEffectiveRole`/`isSuperadmin`.
 */
export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "super_admin" || role === "superadmin";
}

/** Professor ou qualquer papel administrativo (ver `isAdminRole`). */
export function isTeacherOrAdminRole(role: string | null | undefined): boolean {
  return role === "professor" || isAdminRole(role);
}

export function roleLabel(role: EffectiveRole) {
  return {
    superadmin: "Superadministrador",
    admin: "Administrador",
    professor: "Professor",
    student: "Aluno",
  }[role];
}
