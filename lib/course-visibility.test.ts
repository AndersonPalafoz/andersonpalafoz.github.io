import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isLearnerVisibleCourse, isPublishedCourse } from "./course-visibility";

describe("status de publicação do curso", () => {
  it("só published aparece para o aluno; draft/archived/excluído não", () => {
    expect(isLearnerVisibleCourse({ title: "Inglês A1", status: "published" })).toBe(true);
    expect(isLearnerVisibleCourse({ title: "Inglês A1", status: "draft" })).toBe(false);
    expect(isLearnerVisibleCourse({ title: "Inglês A1", status: "archived" })).toBe(false);
    expect(isLearnerVisibleCourse({ title: "Inglês A1", status: "published", deletedAt: new Date() })).toBe(false);
    expect(isPublishedCourse({ status: null })).toBe(true);
  });

  it("guardas de API pública, matrícula, checkout e lista de espera recusam não publicado", () => {
    const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
    expect(read("app/api/courses/route.ts")).toContain('eq(courses.status, "published")');
    expect(read("app/api/courses/route.ts")).toContain('status: "draft"');
    expect(read("app/api/enrollments/route.ts")).toContain('courseRecord.status !== "published"');
    expect(read("app/api/stripe/checkout/route.ts")).toContain('course.status !== "published"');
    expect(read("app/api/courses/waitlist/route.ts")).toContain('eq(courses.status, "published")');
    expect(read("app/cursos/[id]/page.tsx")).toContain('course.status !== "published" && !canPreviewUnpublished');
    expect(read("lib/course-access.ts")).toContain('course.status !== "published"');
  });

  it("migração 0104 é aditiva, existentes published e preços/turma com trava", () => {
    const sql = readFileSync(new URL("../drizzle/migrations/0104_cursos_status_rascunho.sql", import.meta.url), "utf8");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS \"status\" varchar(16) NOT NULL DEFAULT 'published'");
    expect(sql).toContain("'draft', 'published', 'archived'");
    expect(sql).toContain("courses_students_range_check");
    expect(sql).not.toMatch(/\bDROP\b|\bDELETE\b/i);
  });
});
