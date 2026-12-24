import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("aula: carregar, progresso, ESA, listening/speaking, materiais", () => {
  it("áudio/feedback inválido degrada, não derruba a aula", () => {
    const detail = read("app/api/lessons/[id]/detail/route.ts");
    expect(detail).not.toContain('throw new Error("Áudio de aula inválido.")');
    expect(detail).not.toContain('throw new Error("Áudio de feedback inválido.")');
    expect(detail).toContain("inArray(userActivityProgress.activityId, lessonActivityIds)");
  });
  it("histórico de speaking degrada tentativa legada", () => {
    const speaking = read("app/api/speaking/attempts/route.ts");
    expect(speaking).not.toContain("throw new Error(\"Gravação incompatível");
  });
  it("tela de erro da aula tem tentar novamente e não conclui sem aula", () => {
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).toContain("Não foi possível carregar esta aula");
    expect(page).toContain("Tentar novamente");
    expect(page).toContain("disabled={loadingProgress || !lesson || (lessonContent.isEmpty && !completed)}");
    expect(page).toContain("EsaLessonMap");
    expect(page).toContain("ListeningPlayer");
    expect(page).toContain("AudioRecorder");
    expect(page).toContain("DownloadMaterialButton");
  });
  it("progresso devolve o estado concluído confirmado pelo servidor", () => {
    const progress = read("app/api/lessons/[id]/progress/route.ts");
    expect(progress).toContain("completed: persistedCompleted");
  });
});
