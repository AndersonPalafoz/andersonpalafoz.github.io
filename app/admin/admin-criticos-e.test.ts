import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("admin críticos (frente E)", () => {
  it("lixeira de curso com aluno exige confirmação com contagens e definitiva bloqueia", () => {
    const route = read("app/api/admin/courses/route.ts");
    expect(route).toContain("COURSE_TRASH_CONFIRM_IMPACT");
    expect(route).toContain("COURSE_DELETE_BLOCKED_BY_ENROLLMENTS");
    expect(route).toContain("getCourseDeletionImpact");
    const cleanup = read("app/api/scheduled/cleanup-trash/route.ts");
    expect(cleanup).toContain("keptCoursesWithEnrollments");
    const page = read("app/admin/cursos/page.tsx");
    expect(page).toContain("Mover curso para a lixeira?");
    expect(page).not.toContain("Excluir curso permanentemente?");
    expect(page).toContain("Mover mesmo assim");
  });

  it("liberação explica estado vazio e separa erro de carga", () => {
    const api = read("app/api/admin/manual-access/route.ts");
    expect(api).toContain("eligibleStudentsTotal");
    expect(api).toContain("paidCoursesTotal");
    const page = read("app/admin/liberacao-acesso/page.tsx");
    expect(page).toContain("loadError");
    expect(page).toContain("Nenhum curso pago para liberar");
    expect(page).toContain("Nenhuma cortesia nem compra registrada ainda");
  });

  it("pessoas: cartões até 2xl, tabela com rolagem contida e papel com confirmação", () => {
    const page = read("app/admin/usuarios/page.tsx");
    expect(page).toContain("lg:hidden");
    expect(page).toContain("hidden overflow-x-auto 2xl:block");
    expect(page).toContain("min-w-[60rem]");
    expect(page).toContain("pendingRole");
    expect(page).toContain("Trocar papel desta conta?");
    expect(page).not.toContain("user.cpf");
  });

  it("CSV de usuários sem CPF, com auditoria e no-store", () => {
    const route = read("app/api/admin/export-users/route.ts");
    expect(route).not.toContain('"CPF"');
    expect(route).not.toContain("users.cpf");
    expect(route).toContain("export_users");
    expect(route).toContain("private, no-store");
    expect(route).toContain("isNull(users.deletedAt)");
  });
});
