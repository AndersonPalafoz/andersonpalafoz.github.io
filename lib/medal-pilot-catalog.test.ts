import { describe, expect, it } from "vitest";
import { getPilotMedal, isPilotMedalCode, PILOT_MEDALS } from "./medal-pilot-catalog";

describe("catálogo piloto de medalhas", () => {
  it("mantém o catálogo pedagógico autorizado", () => {
    expect(PILOT_MEDALS.map((medal) => medal.code)).toEqual([
      "primeiro-passo",
      "trilha-iniciada",
      "metade-do-caminho",
      "quatro-habilidades",
      "voz-em-pratica",
      "voz-confiante",
      "escuta-em-pratica",
      "primeira-escrita",
      "escrita-em-destaque",
      "revisao-que-fortalece",
      "leitor-em-pratica",
      "explorador-do-vocabulario",
      "mestre-da-gramatica",
      "constancia-na-trilha",
      "constancia-de-um-mes",
      "curso-concluido",
      "conquista-certificada",
      "voz-fluente",
      "escuta-atenta",
      "mente-afiada",
      "participacao-destacada",
      "colaborador-da-turma",
      "dez-aulas","vinte-e-cinco-aulas","quase-la","leitor-assiduo","tesouro-de-palavras",
      "escritor-em-ritmo","tres-dias-seguidos","duas-semanas-de-ritmo","sessenta-dias-de-constancia",
      "precisao-maxima","coragem-para-falar","ideia-brilhante","presenca-exemplar","superacao",
    ]);
  });

  it("usa códigos únicos e requisitos verificáveis", () => {
    expect(new Set(PILOT_MEDALS.map((medal) => medal.code)).size).toBe(PILOT_MEDALS.length);
    for (const medal of PILOT_MEDALS) {
      expect(medal.title.length).toBeGreaterThan(0);
      expect(medal.description.length).toBeGreaterThan(0);
      expect(medal.requirement.length).toBeGreaterThan(0);
    }
  });

  it("resolve somente códigos cadastrados no piloto", () => {
    expect(isPilotMedalCode("voz-em-pratica")).toBe(true);
    expect(getPilotMedal("nao-existe")).toBeNull();
    expect(isPilotMedalCode("nao-existe")).toBe(false);
  });
});

describe("critérios honestos", () => {
  it("vocabulário/gramática/escrita têm gatilho real e reconhecimento como alternativa", () => {
    for (const code of ["explorador-do-vocabulario", "mestre-da-gramatica", "escrita-em-destaque"]) {
      const medal = getPilotMedal(code);
      expect(medal?.trigger).toBe("automatic");
      expect(medal?.requirement).toContain("reconhecimento do professor");
    }
  });

  it("manual só onde não há fonte de dado; automática tem nível e categoria da taxonomia", () => {
    for (const medal of PILOT_MEDALS) {
      expect(["bronze", "prata", "ouro"]).toContain(medal.tier);
      expect(["achievement", "academic", "streak", "mastery", "manual"]).toContain(medal.category);
      if (medal.category === "manual") expect(medal.trigger).toBe("manual");
    }
    expect(PILOT_MEDALS.filter((m) => m.trigger === "manual").map((m) => m.code))
      .toEqual(["participacao-destacada", "colaborador-da-turma", "coragem-para-falar", "ideia-brilhante", "presenca-exemplar", "superacao"]);
  });
});
