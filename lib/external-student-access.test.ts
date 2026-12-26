import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("external student access", () => {
  it("persists first-login password rotation and links external students", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('mustChangePassword: boolean("must_change_password")');
    expect(schema).toContain('userId: integer("user_id")');
    expect(read("app/api/auth/change-password/route.ts")).toContain("mustChangePassword: false");
  });

  it("protects provisioning and sends through the existing email helper", () => {
    const route = read("app/api/admin/external-students/access/route.ts");
    expect(route).toContain("isAdminRole(session?.user?.role)");
    expect(route).toContain("sendEmailNotification");
    expect(route).toContain("temporaryPassword");
  });

  it("exposes the external area, profile and unit progress to students", () => {
    const externalPage = read("app/dashboard/aluno-externo/page.tsx");
    expect(externalPage).toContain("redirect(\"/login?callbackUrl=/dashboard/aluno-externo\")");
    expect(externalPage).toContain("Não foi possível carregar suas turmas");
    expect(externalPage).toContain("Nenhuma turma externa vinculada");
    expect(externalPage).toContain("Média mínima atingida");
    expect(read("app/dashboard/aluno-externo/page.tsx")).toContain("Editar meu perfil");
    expect(read("components/profile-form.tsx")).toContain("/api/user/profile");
    expect(read("next.config.ts")).toContain('source: "/dashboard/aluno-externo/perfil", destination: "/dashboard/perfil", permanent: true');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain('href: "/dashboard/aluno-externo"');
  });

  it("allows password recovery for site accounts and completed external accounts", () => {
    const recovery = read("app/api/auth/forgot-password/route.ts");
    expect(recovery).toContain('"credentials"');
    expect(recovery).toContain('"external-password"');
    expect(recovery).toContain('"admin-created"');
    expect(recovery).toContain('user.passwordHash');
    expect(recovery).toContain('user.loginMethod === "external-password" && user.mustChangePassword !== false');
    expect(recovery).toContain('inArray(users.loginMethod');
    expect(recovery).toContain('isNull(users.deletedAt)');
  });

  it("supports individual administrative resend and live password requirements", () => {
    expect(read("app/api/admin/external-students/access/route.ts")).toContain('body.action === "resend"');
    // O reenvio individual na UI vivia no código morto da antiga página;
    // o atalho do admin aponta para a rota viva de alunos.
    expect(read("app/admin/page.tsx")).toContain('href: "/professor/turmas-externas/alunos"');
    const firstAccess = read("app/primeiro-acesso/page.tsx");
    expect(firstAccess).toContain("requirements");
    expect(firstAccess).toContain("passwordIsStrong");
    expect(firstAccess).toContain("Pelo menos 12 caracteres");
    const resetPage = read("app/redefinir-senha/page.tsx");
    expect(resetPage).toContain("passwordIsStrong");
    expect(resetPage).toContain("Um símbolo");
  });
});
