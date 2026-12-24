import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("lixeira de cursos e materiais (correção 24/12/2026)", () => {
  it("definitivo/restaurar só a partir da lixeira e lixeira repetida não reinicia prazo", () => {
    const courses = read("app/api/admin/courses/route.ts");
    expect(courses).toContain("COURSE_NOT_IN_TRASH");
    expect(courses).toContain("COURSE_ALREADY_IN_TRASH");
    expect(courses).toContain("includeDeleted: restore || permanent");
    const materials = read("app/api/admin/materials/route.ts");
    expect(materials).toContain("MATERIAL_NOT_IN_TRASH");
    expect(materials).toContain("MATERIAL_ALREADY_IN_TRASH");
    const coursesBatch = read("app/api/admin/courses/batch/route.ts");
    expect(coursesBatch).toContain("Só cursos que estão na lixeira podem ser restaurados");
    expect(coursesBatch).toContain("já estão na lixeira");
    const materialsBatch = read("app/api/admin/materials/batch/route.ts");
    expect(materialsBatch).toContain("Só materiais que estão na lixeira podem ser restaurados");
    expect(materialsBatch).toContain("já estão na lixeira");
  });

  it("material com cortesia bloqueia definitivo, exige confirmação na lixeira e cron mantém", () => {
    const impact = read("lib/material-deletion-impact.ts");
    expect(impact).toContain("manualAccessGrants");
    expect(impact).toContain("blockingTotal");
    for (const path of ["app/api/admin/materials/route.ts", "app/api/admin/materials/batch/route.ts"]) {
      const route = read(path);
      expect(route).toContain("MATERIAL_DELETE_BLOCKED_BY_GRANTS");
      expect(route).toContain("MATERIAL_TRASH_CONFIRM_IMPACT");
      expect(route).toContain("getMaterialDeletionImpact");
    }
    const cleanup = read("app/api/scheduled/cleanup-trash/route.ts");
    expect(cleanup).toContain("keptMaterialsWithGrants");
    expect(cleanup).toContain("getMaterialDeletionImpact");
    const manager = read("components/materials-manager.tsx");
    expect(manager).toContain("MATERIAL_TRASH_CONFIRM_IMPACT");
    expect(manager).toContain("Mover mesmo assim");
  });

  it("professor restaura o próprio curso da lixeira (guarda enxerga excluído)", () => {
    const auth = read("lib/admin-auth.ts");
    expect(auth).toContain("includeDeleted?: boolean");
    expect(auth).toContain("course.deletedAt && !options?.includeDeleted");
  });

  it("contador da lixeira tem escopo das listagens e erro não vira zero", () => {
    const counter = read("app/api/admin/trash-count/route.ts");
    expect(counter).toContain("getTeacherManagedCourseIds");
    expect(counter).toContain("eq(materials.instructorId, teacherId)");
    expect(counter).not.toContain("eq(courses.instructor");
    expect(counter).toContain("status: 500");
    expect(counter).not.toContain("total: 0, courses: 0");
  });

  it("tela de cursos separa erro da lixeira de lixeira vazia", () => {
    const page = read("app/admin/cursos/page.tsx");
    expect(page).toContain("trashError");
    expect(page).toContain("Isso não quer dizer que ela esteja vazia");
    expect(page).toContain('loadingTrash || trashError ? "—"');
  });
});
