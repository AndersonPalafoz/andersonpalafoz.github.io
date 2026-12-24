import { describe, expect, it } from "vitest";
import {
  deriveDisplayModality,
  modalityHasLiveMeeting,
  validateCoursePurposeFields,
  validatePurposeModality,
  COURSE_PILOTS,
  ESP_AREAS,
  ESP_NEEDS_ANALYSIS_FIELDS,
  isSingleStudentClass,
} from "./course-purposes";

describe("finalidade tradicional × fins específicos", () => {
  it("curso não classificado (purpose nulo) é válido", () => {
    expect(validateCoursePurposeFields({})).toBeNull();
    expect(validateCoursePurposeFields({ purpose: null, espArea: null })).toBeNull();
  });

  it("tradicional sem área é válido; com área falha", () => {
    expect(validateCoursePurposeFields({ purpose: "tradicional" })).toBeNull();
    expect(
      validateCoursePurposeFields({ purpose: "tradicional", espArea: "viagem_e_conversacao" }),
    ).toMatch(/não tem área/);
  });

  it("ESP exige área conhecida", () => {
    expect(validateCoursePurposeFields({ purpose: "fins_especificos" })).toMatch(/precisa de uma área/);
    expect(
      validateCoursePurposeFields({ purpose: "fins_especificos", espArea: "saude" }),
    ).toMatch(/inválida/);
    expect(
      validateCoursePurposeFields({
        purpose: "fins_especificos",
        espArea: "trabalho_e_entrevista",
      }),
    ).toBeNull();
  });

  it("finalidade desconhecida falha; área sem finalidade falha", () => {
    expect(validateCoursePurposeFields({ purpose: "intensivo" })).toMatch(/inválida/);
    expect(validateCoursePurposeFields({ espArea: "viagem_e_conversacao" })).toMatch(/só existe/);
  });
});

describe("modalidade exibida derivada da entrega", () => {
  it("tipo 1 sem encontros é EAD pleno", () => {
    expect(deriveDisplayModality({ courseType: 1, syncModality: "none" })).toBe("ead_pleno");
  });

  it("tipo 2 com encontro online é EAD assistido", () => {
    expect(deriveDisplayModality({ courseType: 2, syncModality: "online_group" })).toBe("ead_assistido");
    expect(deriveDisplayModality({ courseType: 2, syncModality: "online_individual" })).toBe("ead_assistido");
  });

  it("tipo 2 com encontro presencial é semipresencial", () => {
    expect(deriveDisplayModality({ courseType: 2, syncModality: "presencial" })).toBe("semipresencial");
  });

  it("tipo 5 é presencial com conteúdo online; 3/4 são contratação", () => {
    expect(deriveDisplayModality({ courseType: 5, syncModality: "presencial" })).toBe("presencial_com_online");
    expect(deriveDisplayModality({ courseType: 3, syncModality: "online_individual" })).toBe("particular");
    expect(deriveDisplayModality({ courseType: 4, syncModality: "presencial" })).toBe("externo");
  });

  it("só EAD pleno não tem encontro ao vivo nem chamada", () => {
    expect(modalityHasLiveMeeting("ead_pleno")).toBe(false);
    expect(modalityHasLiveMeeting("ead_assistido")).toBe(true);
    expect(modalityHasLiveMeeting("semipresencial")).toBe(true);
    expect(modalityHasLiveMeeting("presencial_com_online")).toBe(true);
  });
});

describe("decisões D1-D6 aprovadas em 23/12/2026", () => {
  it("D2 jovens/reforço não é área ESP", () => {
    expect(ESP_AREAS.map((a) => a.id)).toEqual(["trabalho_e_entrevista", "viagem_e_conversacao"]);
    expect(validateCoursePurposeFields({ purpose: "fins_especificos", espArea: "jovens_e_reforco_escolar" })).toMatch(/inválida/);
  });
  it("D5 ESP bloqueia EAD pleno e libera assistido/particular", () => {
    expect(validatePurposeModality({ purpose: "fins_especificos", courseType: 1, syncModality: "none" })).toMatch(/EAD pleno/);
    expect(validatePurposeModality({ purpose: "fins_especificos", courseType: 2, syncModality: "online_individual" })).toBeNull();
    expect(validatePurposeModality({ purpose: "tradicional", courseType: 1 })).toBeNull();
  });
  it("D4/D6/pilotos registrados sem conteúdo inventado", () => {
    expect(ESP_NEEDS_ANALYSIS_FIELDS.map((f) => f.id)).toEqual(["objetivo", "contexto_de_uso", "nivel_atual", "prazo"]);
    expect(isSingleStudentClass({ courseType: 3, capacity: 1 })).toBe(true);
    expect(COURSE_PILOTS.tradicional.objectiveSlug).toBe("comecar-do-zero");
    expect(COURSE_PILOTS.finsEspecificos.espArea).toBe("trabalho_e_entrevista");
  });
});
