import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
import { hasStrongConfirmation, isArchivableEntity } from "./lifecycle-archive";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("arquivar e excluir definitivamente", () => {
  it("confirmação forte é exatamente EXCLUIR", () => {
    expect(hasStrongConfirmation("EXCLUIR")).toBe(true);
    expect(hasStrongConfirmation("excluir")).toBe(false);
    expect(hasStrongConfirmation(undefined)).toBe(false);
  });

  it("entidades sem deletedAt usam registro arquivável", () => {
    for (const entity of ["lesson", "module", "activity", "attendance", "external_attendance", "offer_attendance", "grade"]) {
      expect(isArchivableEntity(entity)).toBe(true);
    }
    expect(isArchivableEntity("course")).toBe(false);
  });

  it("definitivo exige arquivado, superadmin e cascata com auditoria", () => {
    const route = read("app/api/admin/lifecycle/route.ts");
    expect(route).toContain("Arquive primeiro");
    expect(route).toContain("exclusiva do superadministrador");
    expect(route).toContain("db.transaction");
    expect(route).toContain("recordLifecycle");
    expect(route).toContain("deleteLessonCascade");
    expect(route).toContain("userActivityProgress");
    expect(route).toContain("gradeReviewRequests");
  });

  it("rotas antigas não apagam tarefa, nota ou material direto", () => {
    expect(read("app/api/admin/atividades/route.ts")).toContain("Arquive a tarefa primeiro");
    expect(read("app/api/professor/tarefas/route.ts")).toContain("Arquive a tarefa primeiro");
    expect(read("app/api/professor/external-classes/route.ts")).toContain("Arquive a nota primeiro");
    expect(read("app/api/admin/materials/[id]/route.ts")).toContain("Material arquivado");
  });

  it("telas mostram arquivar, restaurar e excluir definitivamente", () => {
    const component = read("components/lifecycle-actions.tsx");
    expect(component).toContain("Arquivar");
    expect(component).toContain("Restaurar");
    expect(component).toContain("Excluir definitivamente");
    expect(component).toContain('requireText={pending === "permanent_delete" ? "EXCLUIR" : undefined}');
    expect(read("app/admin/aulas/page.tsx")).toContain('entity="lesson"');
    expect(read("app/admin/aulas/page.tsx")).toContain('entity="module"');
    expect(read("app/admin/avaliacoes/page.tsx")).toContain('entity="activity"');
    expect(read("components/external-class-detail.tsx")).toContain('entity="grade"');
    expect(read("components/internal-classes-workspace.tsx")).toContain('entity="offer"');
  });
});
