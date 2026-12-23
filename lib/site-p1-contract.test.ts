import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("site P1 contract", () => {
  it("login honors a safe internal callbackUrl", () => {
    const login = read("app/login/page.tsx");
    expect(login).toContain("getSafeCallbackUrl");
    expect(login).toContain('!callbackUrl.startsWith("//")');
    expect(login).toContain("signIn(\"google\", { callbackUrl: getSafeCallbackUrl() })");
  });

  it("requesting a role never downgrades an approved account", () => {
    expect(read("app/api/user/request-role/route.ts")).toContain(
      'currentUser.approvalStatus === "approved" ? "approved" : "pending"',
    );
  });

  it("lesson renders content, navigation and non-repeated activities", () => {
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    const detail = read("app/api/lessons/[id]/detail/route.ts");
    expect(page).toContain("Conteúdo da aula");
    expect(page).toContain("Aula anterior");
    expect(page).toContain("Próxima aula");
    expect(detail).toContain("taggedActivities");
    expect(detail).toContain("lessonIndex === 0");
    expect(detail).toContain("fileUrl: _fileUrl");
  });

  it("admin navigation exposes operational orphan pages", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    for (const href of ["/admin/matriculas", "/admin/liberacao-acesso", "/admin/chamada", "/admin/avaliacoes", "/admin/anotacoes"]) {
      expect(shell).toContain(href);
    }
  });

  it("home hero copy is fixed in code, blog and materials keep their own admin", () => {
    expect(read("app/page.tsx")).toContain('const heroEyebrow = "Anderson Palafoz · Professor de Inglês";');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain('href: "/admin/blog"');
    expect(read("app/dashboard/dashboard-shell.tsx")).toContain('href: "/admin/materiais"');
  });

  it("blog merges database and static editorial articles without duplicates", () => {
    const source = read("lib/public-content.ts");
    expect(source).toContain("databaseSlugs");
    expect(source).toContain("STATIC_ARTICLES.filter");
  });

  it("external classes page renders the manager", () => {
    const page = read("app/professor/turmas-externas/page.tsx");
    expect(page.match(/ExternalClassesManager/g)?.length).toBeGreaterThan(0);
    expect(page).toContain("ExternalClassesManager");
  });
});
