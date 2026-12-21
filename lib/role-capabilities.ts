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
 * PROVISÓRIO: o enum `role` do banco hoje só aceita
 * "user" | "professor" | "admin" (drizzle/schema.ts + migration 0003).
 * Não existe valor "super_admin" persistível, então, até a migração
 * que adicionar "super_admin" ao enum e atribuir esse papel à conta
 * do Anderson, o superadmin é a conta dele (role "admin" no banco +
 * e-mail legado). Sem esse provisório, o Anderson perderia as funções
 * exclusivas de superadmin (criar admins, estatísticas comerciais,
 * portão de cupons/auditoria). Ver `requireSuperAdmin` (lib/admin-auth.ts), que
 * usa o mesmo provisório.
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
 * O enum `role` do banco hoje não tem o valor "super_admin", então o
 * TypeScript (tipo Drizzle) recusa comparar `role === "super_admin"`
 * diretamente. A comparação é feita sobre `string` para o código
 * continuar válido quando a migração adicionar o valor ao enum.
 * Não confunde com o provisório de `getEffectiveRole`: aqui só o
 * papel persistido conta, sem e-mail.
 */
export function isSuperAdminRole(role: string | null | undefined): boolean {
  return role === "super_admin";
}

/**
 * Papel administrativo persistido (ou efetivo): "admin", "super_admin"
 * (valor futuro do enum) e "superadmin" (papel efetivo derivado).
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
