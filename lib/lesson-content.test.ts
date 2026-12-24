import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessLessonContent, isGenericLessonTitle, lessonDisplayTitle } from "@/lib/lesson-content";

const read = (path: string) => readFileSync(path, "utf8");

describe("aula sem conteúdo (casca)", () => {
  it("só título é casca e lista o que falta", () => {
    const result = assessLessonContent({ title: "Aula 1" });
    expect(result.isEmpty).toBe(true);
    expect(result.missing).toContain("vídeo");
    expect(result.missing).toContain("atividades");
    expect(result.missing).toContain("listening");
    expect(result.missing).toContain("speaking");
    expect(result.missing).toContain("materiais");
  });

  it("descrição/orientações já tiram a aula da casca", () => {
    expect(assessLessonContent({ title: "Aula 1", description: "Traga o livro." }).isEmpty).toBe(false);
  });

  it("listening sem áudio é apontado; áudio do curso conta", () => {
    const activities = [{ type: "listening" }, { type: "speaking" }];
    expect(assessLessonContent({ activities }).missing).toContain("áudio do listening");
    expect(assessLessonContent({ activities, courseAudioUrl: "https://x/audio.mp3" }).missing).not.toContain("áudio do listening");
  });

  it("pedagogia embutida no content conta como conteúdo, corpo vazio não", () => {
    const content = '<!-- ap-lesson-pedagogy:{"learningObjectives":["Pedir comida"],"evidenceOfLearning":[]} -->';
    const result = assessLessonContent({ content });
    expect(result.hasBody).toBe(false);
    expect(result.hasPedagogy).toBe(true);
    expect(result.isEmpty).toBe(false);
  });

  it("título genérico vira módulo + ordem; título real manda", () => {
    expect(isGenericLessonTitle("Aula 3")).toBe(true);
    expect(isGenericLessonTitle("Present Simple na prática")).toBe(false);
    expect(lessonDisplayTitle({ title: "Aula 3", order: 3, moduleTitle: "Gramática do dia a dia" }))
      .toBe("Gramática do dia a dia — Aula 3");
    expect(lessonDisplayTitle({ title: "Present Simple na prática", order: 3, moduleTitle: "X" }))
      .toBe("Present Simple na prática");
    expect(lessonDisplayTitle({ title: "", order: 2 })).toBe("Aula 2");
  });

  it("tela do aluno não mostra seção vazia nem promessa falsa", () => {
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).not.toContain("Esta aula não tem vídeo");
    expect(page).not.toContain("Nenhum material extra anexado");
    expect(page).not.toContain("Nenhuma atividade de Listening está vinculada");
    expect(page).toContain("Esta aula ainda está sendo preparada.");
    expect(page).toContain("lessonContent.isEmpty && !completed");
    expect(page).toContain("{materials.length > 0 && (");
    expect(page).toContain("{hasPracticalActivities && (");
    const esa = read("components/esa-lesson-map.tsx");
    expect(esa).toContain("activities.length > 0");
  });

  it("servidor não conclui aula-casca, mas desmarcar segue livre", () => {
    const progress = read("app/api/lessons/[id]/progress/route.ts");
    expect(progress).toContain("assessLessonContent");
    expect(progress).toContain("lessonEmpty: true");
    expect(progress.indexOf("if (completed)")).toBeLessThan(progress.indexOf("lessonEmpty: true"));
  });
});
