import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { enrollmentProgressPercent } from "./enrollment-progress";
import { personOptionLabel } from "./person-label";
import { activityDescriptionText, activityTypeLabel } from "./activity-text";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("progresso 9% x 0%: fonte única", () => {
  it("aulas concluídas vencem a coluna gravada zerada", () => {
    // Caso da conta de testes: 1 de 11 aulas = 9% no topo, 0% no histórico.
    expect(enrollmentProgressPercent({ storedProgress: 0, completedLessons: 1, totalLessons: 11 })).toBe(9);
  });
  it("sem aulas no curso, vale a coluna gravada limitada a 0-100", () => {
    expect(enrollmentProgressPercent({ storedProgress: 40, totalLessons: 0 })).toBe(40);
    expect(enrollmentProgressPercent({ storedProgress: 140 })).toBe(100);
    expect(enrollmentProgressPercent({ storedProgress: null })).toBe(0);
  });
  it("getUserEnrollments deriva o progresso das aulas", () => {
    const db = read("./db.ts");
    expect(db).toContain("enrollmentProgressPercent");
    expect(db).toContain("completedLessonsByCourse");
  });
});

describe("seletor homônimo", () => {
  it("nome igual se distingue pelo e-mail", () => {
    expect(personOptionLabel({ id: 1, name: "Maria Silva", email: "maria1@exemplo.com" })).toBe("Maria Silva — maria1@exemplo.com");
    expect(personOptionLabel({ id: 2, name: "Maria Silva", email: "maria2@exemplo.com" })).toBe("Maria Silva — maria2@exemplo.com");
  });
  it("sem nome usa e-mail; sem nada usa o id", () => {
    expect(personOptionLabel({ name: null, email: "a@exemplo.com" })).toBe("a@exemplo.com");
    expect(personOptionLabel({ id: 7, name: " ", email: null })).toBe("Usuário #7");
  });
  it("seletores de professor responsável e matrícula usam o rótulo", () => {
    expect(read("../app/admin/usuarios/page.tsx")).toContain("personOptionLabel(teacher)");
    expect(read("../app/admin/usuarios/page.tsx")).toContain("personOptionLabel(t)");
    expect(read("../app/admin/matriculas/page.tsx")).toContain("personOptionLabel(student)");
  });
});

describe("quiz HTML no quadro do aluno", () => {
  it("tags viram texto legível com quebras", () => {
    expect(activityDescriptionText("<p>Choose the <b>correct</b> option:</p><ul><li>goes</li><li>go</li></ul>"))
      .toBe("Choose the correct option:\n• goes\n• go");
    expect(activityDescriptionText("Fish &amp; chips&nbsp;today")).toBe("Fish & chips today");
    expect(activityDescriptionText(null)).toBe("");
    expect(activityDescriptionText("Texto puro sem HTML")).toBe("Texto puro sem HTML");
  });
  it("quadro do aluno e aula usam o texto, não o HTML cru", () => {
    expect(read("../components/student-activities-board.tsx")).toContain("activityDescriptionText(activity.description)");
  });
  it("tipo da atividade em português, nunca o valor cru", () => {
    expect(activityTypeLabel("exercise")).toBe("Exercício");
    expect(activityTypeLabel("assignment")).toBe("Tarefa");
    expect(activityTypeLabel("desconhecido")).toBe("Atividade");
    expect(read("../app/admin/avaliacoes/page.tsx")).toContain("activityTypeLabel(activity.type)");
  });
});

describe("dashboard exportar e linguagem", () => {
  const pdfExport = read("../app/dashboard/dashboard-pdf-export.tsx");
  it("PDF inclui os cursos, não só o resumo", () => {
    expect(pdfExport).toContain("...summaryRows");
    expect(pdfExport).toContain("rows.length");
  });
  it("exportar sem curso e LinkedIn sem certificado ficam desabilitados", () => {
    expect(pdfExport).toContain("enrollmentsCount === 0");
    expect(pdfExport).toContain("certificatesCount === 0");
  });
  it("sem (s) e sem linguagem técnica visível", () => {
    expect(pdfExport).not.toContain("certificado(s)");
    expect(read("../app/admin/mensagens/page.tsx")).not.toContain("} exibidas");
    expect(read("../app/admin/relatorios-academicos/page.tsx")).not.toContain("Neon");
    expect(read("../app/dashboard/dashboard-shell.tsx")).not.toContain("Pilotos (molde)");
  });
});
