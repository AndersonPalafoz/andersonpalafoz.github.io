import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const teacherHelpers = readFileSync(new URL("../../lib/teacher.ts", import.meta.url), "utf8");
const tasksPage = readFileSync(new URL("./tarefas/page.tsx", import.meta.url), "utf8");
const speakingPage = readFileSync(new URL("./progresso-aulas/page.tsx", import.meta.url), "utf8");
const speakingRoute = readFileSync(new URL("../api/professor/progress-speaking/route.ts", import.meta.url), "utf8");
const nextConfig = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
const summaryRoute = readFileSync(new URL("../api/professor/resumo/route.ts", import.meta.url), "utf8");

 describe("Painel do professor: contrato de dados reais", () => {
  it("não contém condições permissivas que expõem dados globais", () => {
    expect(teacherHelpers).not.toContain("|| true");
    expect(nextConfig).toContain('{ source: "/professor/progresso", destination: "/professor/progresso-aulas", permanent: true }');
  });

  it("carrega o seletor de cursos por endpoint autenticado do professor", () => {
    expect(tasksPage).toContain('fetch("/api/professor/courses", { cache: "no-store" })');
    expect(tasksPage).not.toContain('fetch("/api/courses")');
  });

  it("não usa nota padrão nem avaliação automática de speaking", () => {
    expect(speakingPage).not.toContain("useState<number>(85)");
    expect(speakingRoute).not.toContain("analyzeSpeakingAudio");
    expect(speakingRoute).not.toContain("triggerAIAnalysis");
    // Nota opcional: em branco salva feedback sem nota (null), nunca inventada.
    expect(speakingRoute).toContain("Informe uma nota entre 0 e 100, ou deixe a nota em branco.");
  });

  it("escopa o resumo de turmas externas ao professor autenticado", () => {
    expect(summaryRoute).toContain("externalClasses.teacherId");
    expect(summaryRoute).toContain("materialCourseId");
  });
});
