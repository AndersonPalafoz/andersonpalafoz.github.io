import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isCourseFree, isExternalCourse } from "./course-pricing";
import { exactCourseProgressPercent, enrollmentProgressPercent } from "./enrollment-progress";

// Correções CURSOS ALUNO 24/12/2026 — testes focados dos 6 achados.
const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("gratuidade única: o preço manda", () => {
  it("isFree=true com preço > 0 é PAGO (não vaza, vende e matricula como pago)", () => {
    expect(isCourseFree({ isFree: true, price: "100.00" })).toBe(false);
    expect(isCourseFree({ isFree: true, price: 0.01 })).toBe(false);
  });
  it("preço zerado/ausente é gratuito mesmo com isFree=false", () => {
    expect(isCourseFree({ isFree: false, price: "0" })).toBe(true);
    expect(isCourseFree({ isFree: false, price: null })).toBe(true);
    expect(isCourseFree({})).toBe(true);
  });
  it("preço ilegível é pago (fail-closed), nunca gratuito", () => {
    expect(isCourseFree({ isFree: true, price: "abc" })).toBe(false);
  });
  it("externo é só courseType 4", () => {
    expect(isExternalCourse({ courseType: 4 })).toBe(true);
    expect(isExternalCourse({ courseType: 1 })).toBe(false);
    expect(isExternalCourse({})).toBe(false);
  });
  it("acesso, matrícula, checkout e UI usam a mesma função", () => {
    expect(read("lib/course-access.ts")).toContain('from "@/lib/course-pricing"');
    expect(read("app/api/enrollments/route.ts")).toContain("isCourseFree(courseRecord)");
    expect(read("app/api/stripe/checkout/route.ts")).toContain("isCourseFree(course)");
    expect(read("components/course-catalog.tsx")).toContain("isCourseFree(course)");
    expect(read("components/enroll-button.tsx")).toContain("isCourseFree({ isFree, price })");
    expect(read("app/cursos/[id]/page.tsx")).toContain("isCourseFree(course)");
    // Nenhuma camada volta a decidir só pela marca isFree:
    expect(read("app/api/stripe/checkout/route.ts")).not.toContain("if (course.isFree)");
    expect(read("app/api/enrollments/route.ts")).not.toContain("isFree === true &&");
  });
});

describe("externo gratuito não vaza conteúdo", () => {
  it("gate central barra externo antes do atalho de gratuito", () => {
    const source = read("lib/course-access.ts");
    const externalGate = source.indexOf("if (isExternalCourse(course)) return hasCourseEnrollmentAccess");
    const freeShortcut = source.indexOf("if (isCourseFree(course)) return true;");
    expect(externalGate).toBeGreaterThan(-1);
    expect(freeShortcut).toBeGreaterThan(externalGate);
  });
  it("módulos/aulas nem prévia de títulos entregam para externo sem vínculo", () => {
    for (const path of ["app/api/courses/[id]/modules/route.ts", "app/api/modules/[id]/lessons/route.ts"]) {
      expect(read(path), path).toContain("isExternalCourse(course)");
      expect(read(path), path).toContain("Este curso externo exige autorização.");
    }
  });
});

describe("externalRedirectUrl não vaza", () => {
  it("catálogo só recebe booleano, nunca a URL", () => {
    const page = read("app/cursos/page.tsx");
    expect(page).toContain("hasExternalEnvironment: Boolean(curso.externalRedirectUrl)");
    expect(page).not.toContain("externalRedirectUrl: curso.externalRedirectUrl");
    const catalog = read("components/course-catalog.tsx");
    expect(catalog).not.toContain("externalRedirectUrl");
    expect(catalog).toContain("hasExternalEnvironment");
  });
  it("CTA da página do curso exige acesso", () => {
    expect(read("app/cursos/[id]/page.tsx")).toContain(
      "hasCourseAccess && course.externalRedirectUrl",
    );
  });
});

describe("percentual exato (certificado/progresso)", () => {
  it("199/200 é 99, nunca 100; 200/200 é 100", () => {
    expect(exactCourseProgressPercent(199, 200)).toBe(99);
    expect(exactCourseProgressPercent(200, 200)).toBe(100);
    expect(exactCourseProgressPercent(0, 0)).toBe(0);
    expect(exactCourseProgressPercent(250, 200)).toBe(100);
    expect(enrollmentProgressPercent({ completedLessons: 199, totalLessons: 200 })).toBe(99);
  });
  it("certificado exige contagem completa e revogado não é elegível", () => {
    const source = read("lib/certificate-service.ts");
    expect(source).toContain("completion.completedCount >= completion.totalLessons");
    expect(source).toContain("getCertificateRevocation(existing.id)");
    expect(source).not.toContain("Math.round((completedCount / lessonIds.length) * 100)");
  });
  it("progresso do curso é derivado no servidor, não do cliente", () => {
    const source = read("app/api/courses/[id]/progress/route.ts");
    expect(source).toContain("lessonProgress.completed, 1");
    expect(source).not.toContain("body.lessonsCompleted");
    expect(source).not.toContain("const { lessonsCompleted, totalLessons } = body");
  });
});

describe("Meus cursos: filtro e vínculos alternativos", () => {
  it("getUserEnrollments filtra cancelado/lixeira e inclui oferta/cortesia/compra", () => {
    const source = read("lib/db.ts");
    expect(source).toContain('row.status === "active" || row.status === "completed"');
    expect(source).toContain("!row.course.deletedAt");
    expect(source).toContain('accessSource: "course-offer"');
    expect(source).toContain('accessSource: "manual-grant"');
    expect(source).toContain('accessSource: "purchase"');
    expect(source).toContain("isNull(schema.courseOffers.deletedAt)");
  });
  it("histórico mantém inativos explicitamente", () => {
    expect(read("app/api/user/historico/route.ts")).toContain("includeInactive: true");
  });
});
