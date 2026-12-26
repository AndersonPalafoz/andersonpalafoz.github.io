import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
import { isLessonTrashContainer, lessonTrashOriginModuleId, trashCourseId } from "./lesson-module-trash";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("lixeira de aulas e módulos", () => {
  it("módulo na lixeira sai das leituras ativas pelo courseId negativo", () => {
    expect(trashCourseId(5)).toBe(-5);
    expect(isLessonTrashContainer({ courseId: -5, description: "[[lixeira-aulas:origem=9]]" })).toBe(true);
    expect(isLessonTrashContainer({ courseId: -5, description: "Módulo comum" })).toBe(false);
    expect(lessonTrashOriginModuleId("[[lixeira-aulas:origem=9]]")).toBe(9);
  });

  it("definitivo só da lixeira, superadmin e bloqueado por progresso", () => {
    const lessons = read("app/api/admin/lessons/route.ts");
    const modules = read("app/api/admin/courses/[id]/modules/route.ts");
    for (const source of [lessons, modules]) {
      expect(source).toContain("requireSuperAdmin");
      expect(source).toContain("NOT_IN_TRASH");
      expect(source).toContain("DELETE_BLOCKED_BY_PROGRESS");
      expect(source).toContain("CONFIRM_IMPACT");
      expect(source).toContain("syncCourseModuleCount");
    }
  });

  it("telas têm excluir, lixeira, restaurar e definitivo com confirmação", () => {
    const aulas = read("app/admin/aulas/page.tsx");
    const modulos = read("app/admin/cursos/[id]/modulos/page.tsx");
    expect(aulas).toContain("Lixeira de aulas");
    expect(aulas).toContain("Excluir definitivamente");
    expect(modulos).toContain("Lixeira de módulos");
    expect(modulos).toContain("Excluir definitivamente");
    expect(aulas).toContain("trash-updated");
    expect(modulos).toContain("trash-updated");
  });

  it("lixeira de aulas atualiza na tela sem recarregar a lista", () => {
    const aulas = read("app/admin/aulas/page.tsx");
    // Ação atualiza lista e lixeira localmente e reconcilia em silêncio,
    // sem o recarregamento que limpa as aulas da tela.
    expect(aulas).toContain("refreshLessonsSilently");
    expect(aulas).toContain("setTrashLessons((current) => current.some((item) => item.id === lesson.id) ? current : [...current, lesson])");
    const actionBlock = aulas.slice(aulas.indexOf("const runLessonAction"), aulas.indexOf("const handleCreateLesson"));
    expect(actionBlock).not.toContain("retryLessons()");
    expect(actionBlock).not.toContain("window.location");
  });

  it("módulos só falam em primeiro módulo quando não há nenhum", () => {
    const modulos = read("app/admin/cursos/[id]/modulos/page.tsx");
    expect(modulos).toContain('modules.length === 0 ? "Construa o primeiro módulo do curso"');
    expect(modulos).toContain("Adicione outro módulo");
  });
});
