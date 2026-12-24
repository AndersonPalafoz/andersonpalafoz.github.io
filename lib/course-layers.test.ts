import { describe, expect, it } from "vitest";
import {
  canEditLayer,
  canViewLayer,
  coursePlanGaps,
  effectiveAudience,
  filterMaterialsForActor,
  lessonPlanGaps,
  publicCoursePlanSummary,
  resolveFrozenVersion,
  sanitizeForStudent,
  scriptTotalMinutes,
  validateMaterialLayerFields,
} from "./course-layers";

const aluno = { role: "user", isEnrolled: true };
const alunoFora = { role: "user", isEnrolled: false };
const professorDoCurso = { role: "professor", isCourseTeacher: true };
const professorDeFora = { role: "professor", isCourseTeacher: false };
const admin = { role: "admin" };
const superadmin = { role: "super_admin" };

describe("permissões por camada", () => {
  it("aluno matriculado vê material do aluno e nunca o do professor", () => {
    expect(canViewLayer("material_aluno", aluno)).toBe(true);
    expect(canViewLayer("material_professor", aluno)).toBe(false);
    expect(canViewLayer("plano_aula_roteiro", aluno)).toBe(false);
    expect(canViewLayer("plano_curso", aluno)).toBe(false);
  });

  it("aluno não matriculado não vê nem material do aluno", () => {
    expect(canViewLayer("material_aluno", alunoFora)).toBe(false);
  });

  it("professor só nas camadas dos seus cursos; admin/superadmin em tudo", () => {
    for (const layer of ["material_aluno", "material_professor", "plano_curso", "plano_aula_roteiro"] as const) {
      expect(canViewLayer(layer, professorDoCurso)).toBe(true);
      expect(canViewLayer(layer, professorDeFora)).toBe(false);
      expect(canViewLayer(layer, admin)).toBe(true);
      expect(canViewLayer(layer, superadmin)).toBe(true);
      expect(canEditLayer(layer, professorDoCurso)).toBe(true);
      expect(canEditLayer(layer, aluno)).toBe(false);
    }
  });
});

describe("audiência do material", () => {
  it("material antigo sem audiência é do aluno, exceto gabarito/rubrica/slides do professor", () => {
    expect(effectiveAudience({})).toBe("aluno");
    expect(effectiveAudience({ kind: "worksheet" })).toBe("aluno");
    expect(effectiveAudience({ kind: "gabarito" })).toBe("professor");
    expect(effectiveAudience({ kind: "gabarito", audience: "aluno" })).toBe("professor");
    expect(effectiveAudience({ audience: "professor", kind: "worksheet" })).toBe("professor");
  });

  it("gabarito marcado como aluno é erro de validação", () => {
    expect(validateMaterialLayerFields({ audience: "aluno", kind: "gabarito" })).toMatch(/nunca/);
    expect(validateMaterialLayerFields({ audience: "professor", kind: "gabarito" })).toBeNull();
    expect(validateMaterialLayerFields({ audience: "aluno", kind: "worksheet", phase: "antes" })).toBeNull();
    expect(validateMaterialLayerFields({ phase: "meio" })).toMatch(/Fase/);
  });

  it("filtro do aluno nunca entrega material do professor", () => {
    const materials = [
      { id: 1, audience: "aluno", kind: "worksheet" },
      { id: 2, audience: "professor", kind: "gabarito" },
      { id: 3, kind: "gabarito" },
      { id: 4, kind: "leitura" },
    ];
    expect(filterMaterialsForActor(materials, aluno).map((m) => m.id)).toEqual([1, 4]);
    expect(filterMaterialsForActor(materials, professorDoCurso)).toHaveLength(4);
    expect(filterMaterialsForActor(materials, alunoFora)).toHaveLength(0);
  });

  it("sanitizeForStudent remove campos de professor do payload", () => {
    const clean = sanitizeForStudent({
      id: 1,
      title: "Sessão 1",
      objectiveStudent: "Contar o fim de semana",
      objectiveTeacher: "Past simple",
      scriptSteps: [{ title: "Aquecimento" }],
      gabarito: "1. went",
      audience: "aluno",
    });
    expect(clean).toEqual({
      id: 1,
      title: "Sessão 1",
      objectiveStudent: "Contar o fim de semana",
    });
  });
});

describe("plano de curso, plano de aula e roteiro", () => {
  it("checklist aponta o que falta sem inventar conteúdo", () => {
    expect(coursePlanGaps(null)).toHaveLength(5);
    expect(
      coursePlanGaps({
        summary: "Resumo",
        generalObjectives: ["Objetivo"],
        expectedOutcome: "Resultado",
        methodology: "Metodologia",
        assessment: "Avaliação",
      }),
    ).toEqual([]);
    expect(lessonPlanGaps({ objectiveStudent: "Você consegue…" })).toEqual([
      "objetivo do professor",
      "roteiro passo a passo",
    ]);
  });

  it("tempo do roteiro soma os passos", () => {
    expect(
      scriptTotalMinutes({
        scriptSteps: [
          { title: "Aquecimento", minutes: 5 },
          { title: "Prática", minutes: 15 },
          { title: "Fechamento" },
        ],
      }),
    ).toBe(20);
  });

  it("resumo público não expõe miolo interno do plano", () => {
    const summary = publicCoursePlanSummary({
      summary: "Resumo",
      generalObjectives: ["Objetivo"],
      expectedOutcome: "Resultado",
      methodology: "Interno",
      assessment: "Interno",
      references: ["Interno"],
    });
    expect(summary).toEqual({
      summary: "Resumo",
      generalObjectives: ["Objetivo"],
      expectedOutcome: "Resultado",
    });
  });

  it("versão congelada: correção de erro entra, melhoria espera a próxima turma", () => {
    expect(resolveFrozenVersion({ turmaVersion: 1, currentVersion: 2, changeKind: "correcao_erro" })).toBe(2);
    expect(resolveFrozenVersion({ turmaVersion: 1, currentVersion: 2, changeKind: "melhoria" })).toBe(1);
  });
});
