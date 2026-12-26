import { describe, expect, it } from "vitest";
import {
  isCommercialMediaLicense,
  isPendingHumanReplacement,
  SYNTHETIC_PILOT_MEDIA_IDS,
  validateHumanMediaRecord,
} from "./midia-humana";

describe("isPendingHumanReplacement (Ana/Carlos sintético)", () => {
  it("bloqueia áudio e vídeo das 12 aulas da Gramática A2", () => {
    for (let aula = 1; aula <= 12; aula++) {
      const nn = String(aula).padStart(2, "0");
      expect(
        isPendingHumanReplacement(
          `supabase:course-media/gramatica-a2/audio/aula-${nn}.mp3`,
        ),
      ).toBe(true);
      expect(
        isPendingHumanReplacement(
          `supabase:course-media/gramatica-a2/video/aula-${nn}.mp4`,
        ),
      ).toBe(true);
    }
  });

  it("não bloqueia imagem, ficha, gabarito nem mídia humana futura", () => {
    expect(
      isPendingHumanReplacement(
        "supabase:course-media/gramatica-a2/imagens/aula-03.png",
      ),
    ).toBe(false);
    expect(
      isPendingHumanReplacement(
        "supabase:course-media/gramatica-a2/materiais/aula-03-ficha-aluno.pdf",
      ),
    ).toBe(false);
    expect(
      isPendingHumanReplacement(
        "supabase:course-media/gramatica-a2/audio/aula-03-humano-anderson.mp3",
      ),
    ).toBe(false);
    expect(isPendingHumanReplacement(null)).toBe(false);
    expect(isPendingHumanReplacement("https://www.youtube.com/watch?v=abc")).toBe(false);
  });
});

describe("licenças comerciais", () => {
  it("aceita own-work, domínio público, CC0 e CC BY", () => {
    for (const license of ["own-work", "Public domain", "CC0-1.0", "CC-BY-4.0", "CC-BY-2.0"]) {
      expect(isCommercialMediaLicense(license)).toBe(true);
    }
  });

  it("recusa NC, ND, BY-SA e licença vazia/inventada", () => {
    for (const license of ["CC-BY-NC-4.0", "CC-BY-ND-4.0", "CC-BY-SA-4.0", "", "grátis da internet"]) {
      expect(isCommercialMediaLicense(license)).toBe(false);
    }
  });
});

describe("validateHumanMediaRecord", () => {
  it("sintético para aluno é bloqueado; molde de professor passa", () => {
    const base = { origin: "sintetico-molde-interno" as const, license: "own-work" };
    expect(validateHumanMediaRecord({ ...base, audience: "aluno" }).length).toBeGreaterThan(0);
    expect(validateHumanMediaRecord({ ...base, audience: "professor-molde" })).toEqual([]);
  });

  it("humano de terceiro exige autor, fonte e data", () => {
    const problems = validateHumanMediaRecord({
      origin: "humano-terceiro-licenciado",
      audience: "aluno",
      license: "CC-BY-4.0",
    });
    expect(problems.length).toBe(3);
    expect(
      validateHumanMediaRecord({
        origin: "humano-terceiro-licenciado",
        audience: "aluno",
        license: "CC-BY-4.0",
        author: "Alan Cleaver",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Job_interview.jpg",
        checkedAt: "2026-12-24",
      }),
    ).toEqual([]);
  });

  it("terceiro por link externo passa com crédito, licença e tarefa, sem baixar", () => {
    expect(
      validateHumanMediaRecord({
        origin: "humano-terceiro-link-externo",
        audience: "aluno",
        license: "Termos da fonte — uso por link/embed oficial",
        author: "VOA Learning English",
        sourceUrl: "https://learningenglish.voanews.com/",
        licenseUrl: "https://learningenglish.voanews.com/",
        credit: "VOA Learning English",
        task: "Ouça e responda às perguntas de gist e detalhe.",
        checkedAt: "2026-12-26",
        downloaded: false,
        redistributed: false,
      }),
    ).toEqual([]);
  });

  it("link externo sem crédito/tarefa ou baixado/redistribuído é bloqueado", () => {
    const problems = validateHumanMediaRecord({
      origin: "humano-terceiro-link-externo",
      audience: "aluno",
      license: "Termos da fonte",
      author: "Canal de terceiro",
      sourceUrl: "https://example.com/video",
      checkedAt: "2026-12-26",
      downloaded: true,
      redistributed: true,
    });
    expect(problems.join(" ")).toContain("crédito visível");
    expect(problems.join(" ")).toContain("tarefa pedagógica");
    expect(problems.join(" ")).toContain("não pode ser baixado");
    expect(problems.join(" ")).toContain("não pode ser redistribuído");
  });

  it("gravação própria de Anderson para aluno passa", () => {
    expect(
      validateHumanMediaRecord({
        origin: "humano-proprio",
        audience: "aluno",
        license: "own-work",
        author: "Anderson Palafoz",
      }),
    ).toEqual([]);
  });

  it("pilotos sintéticos estão nomeados como molde", () => {
    expect(SYNTHETIC_PILOT_MEDIA_IDS).toContain("ESP-AUD-1");
    expect(SYNTHETIC_PILOT_MEDIA_IDS).not.toContain("AMB-1");
  });
});
