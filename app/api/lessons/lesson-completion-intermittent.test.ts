import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const route = readFileSync("app/api/lessons/[id]/progress/route.ts", "utf8");
const page = readFileSync("app/cursos/[id]/aulas/[lessonId]/page.tsx", "utf8");

describe("conclusão intermitente: guardas", () => {
  it("efeitos colaterais isolados depois de persistir", () => {
    const persistAt = route.indexOf("await updateLessonProgress");
    for (const label of ['"xp/streak/evento"', '"sincronizar matrícula"', '"certificado"', '"medalhas"']) {
      const at = route.indexOf(`runIsolated(${label}`);
      expect(at, label).toBeGreaterThan(persistAt);
    }
    expect(route).toContain("completed: persistedCompleted");
    expect(route).toContain("pendingSideEffects");
    expect(route).toContain("courseProgress");
  });

  it("cliente: guarda de toque duplo, retry transitório e reconciliação", () => {
    expect(page).toContain("togglingCompleteRef");
    expect(page).toContain("shouldRetryCompletion");
    expect(page).toContain("detail.completed === desired");
  });
});
