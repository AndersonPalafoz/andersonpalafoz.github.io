import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("desvincular aluno", () => {
  it("matrícula do curso: query string, idempotente e sem zerar progresso", () => {
    const route = read("app/api/admin/enrollments/route.ts");
    expect(route).toContain('searchParams.get("enrollmentId")');
    expect(route).toContain("Aluno já estava desvinculado");
    expect(route).not.toContain('status: "cancelled", progress: 0');
    expect(read("app/admin/matriculas/page.tsx")).toContain("enrollmentId=${enrollment.id}");
  });

  it("turma: cancela e espelha na matrícula do curso, sem apagar histórico", () => {
    const route = read("app/api/course-offers/[id]/students/route.ts");
    expect(route).toContain('searchParams.get("studentId")');
    expect(route).toContain('status: "cancelled"');
    expect(route).toContain("mirrorEnrollmentStatus");
    expect(route).not.toContain("db.delete(courseOfferStudents)");
  });

  it("desvinculado some da turma e do resumo; erro aparece na tela", () => {
    expect(read("app/professor/turmas-internas/[id]/page.tsx")).toContain('ne(courseOfferStudents.status, "cancelled")');
    expect(read("app/api/course-offers/[id]/academic-summary/route.ts")).toContain('ne(courseOfferStudents.status, "cancelled")');
    expect(read("components/internal-class-detail.tsx")).toContain("editError && !editing");
  });
});
